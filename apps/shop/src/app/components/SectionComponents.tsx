import { ROUTER_BASENAME } from "../features/site/languageAddress";
import { backgroundImageValue } from "../features/site/backgroundSources";
export { ProductMainSection, ProductRelatedSection, ProductReviewsSection, ProductRecentSection, ShopMainSection } from "./productParts";
import { m, useMotionValue, useSpring } from "motion/react";
import { needsChoice as hasChoices, quickAddChoice } from "../features/site/buyable";
import { notForSale } from "../features/site/comingSoon";
import { displayPrice, showsSale } from "../features/site/displayPrice";
import { type CSSProperties, type ReactNode, createContext, lazy, Suspense, useContext, useEffect, useId, useRef, useState } from "react";
import { Send, ChevronLeft, ChevronRight, MapPin, Clock, Users, Navigation, Eye } from "lucide-react";
import CardHoverPhoto from "../features/site/CardHoverPhoto.tsx";
import { cardHoverPhoto } from "../features/site/cardHoverPhoto";
import { CardSwatches } from "../features/site/CardSwatches";
import { productOptions } from "../../shared/productOptions";
import { QuickView } from "../features/site/QuickView";
import { useCurrency } from "../CurrencyContext";
import { useCart } from "../CartContext";
import { resolveStaffNoteRows } from "../features/site/staffNotes";
import { textGradientStyle, hoverEffectClassName, hoverEffectGlowStyle, imageFilterCss, imageObjectPositionFromFocal } from "./sectionStyleHelpers";
import { resolveSharedBlocks } from "../features/site/sharedBlocks";
import { UP_TO } from "../features/site/breakpoints";
import { fb } from "./sectionFallbacks";
import { catalogFulfillmentItems } from "../features/site/checkoutFulfillment";
import { bagFreeShipThreshold, bestFreeShipThreshold, offerFreeShipThreshold, shippableBagTotal, shopFreeShipThreshold } from "../features/site/freeShipThreshold";
import { fillBannerText, FREE_SHIPPING_TOKEN } from "../features/site/promises";
import { loadShippingProfiles } from "../features/site/shippingProfilesLoad";
import { loadAutomaticOffers } from "../features/site/automaticOffersLoad";
import { inEditorPreview } from "../lib/trackingGuard";
import { bookingInfoOnce } from "../features/site/bookTimeAsk";
import { isBookingPreview, previewBookings } from "../features/site/bookTimePreview";
import { subscribePreview } from "../features/site/previewTab";
import { useBookingsLive } from "../features/site/bookingsLive";
import { cardPrice, groupServices, lengthText, moneyText as bookingMoney, peopleFor, sectionServices, type BookingInfo } from "../features/site/bookTimeRules";
import { bookWithHref, directionsUrl, hoursRows, menuServices, personWords, teamRows } from "../features/site/serviceSections";
import { faqAnchors, faqJsonLd, filterFaq, groupFaq, safeJson, type FaqItem } from "../features/site/faqHelp";
import { submitContactMessage } from "../features/site/contactMessages";
import { OTHER, formMessage, missingAnswers, questionsOf, type Reply } from "../features/site/formBuilder";
import { googleFontHref } from "../features/site/fonts";
import { useSectionCopy, useSectionDesign, useSectionPage, useShopName } from "./sectionCopy";
import { useSitePages } from "../features/site/sitePages";
import { appBlockSrc, useAppBlocks } from "../features/site/appBlocks";
import { shopProfile } from "../../lib/shopProfile";
import { allTags, latestPosts, postCard } from "../features/site/blogPosts";
import { isEmailAddress, subscribeNewsletter } from "../features/site/newsletterSignup";
import { WelcomeLine } from "../features/site/WelcomeLine";
import { slugify } from "../features/site/storeMenu";
import { followInPage, keepPreviewParam, productCardHref, siteHref } from "../features/site/siteHref";
import { productHref, productSlugOf } from "../lib/productHref";
import { fittedColumns, pickBook, sectionBookQuery, selectBooks } from "../features/site/merchandising";
import { useDesigning } from "../features/site/designing";
import { wrappedAttrs } from "../features/site/openingDay";
import { aspectRatioValue } from "../features/site/imageAspect";
import { ResponsiveImage } from "./ResponsiveImage";
import { mediaKey, phonePhoto } from "../features/site/mediaRef";
import { wantsLightText } from "../features/site/colorSchemes";
import { ColourBandSection } from "../features/site/ColourBands";
import { ProductRowsSection } from "../features/site/ProductRows";
import { ProductLineSection, RoomScene } from "../features/site/RoomScene";
import { HalfListSection, Halves } from "../features/site/Halves";
import { halfSide } from "../features/site/halfLayout";
import { ProductWallSection } from "../features/site/ProductWall";
import { CardLines } from "../features/site/CardLines";
import { ShopDrawing, shopDrawingUrl } from "../features/site/shopDrawing";
import { placeholderImage } from "../features/site/constants";
import { gridPhotoSizes, photoSrcSet, FEATURE_PHOTO_SIZES, smallPhotoUrl } from "../features/site/photoSources";
import { roomForBar } from "../features/site/roomForBar";
import { framingStyle } from "../features/site/photoFraming";
import { PhotoToneDefs } from "../features/site/PhotoToneDefs";
import { shopInstant } from "../features/site/shopTime";
import { launchTimeOf, nextLaunch, stillComingSoon } from "../../shared/launchDay";
import { useShopSocial } from "../features/site/shopSocial";

// ──────────────────────────────
// Animation helper
// ──────────────────────────────

function AnimationContainer({ children, enabled, delay = 0, className }: any) {
  if (!enabled) return children;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      // In Studio anything on the screen can be clicked, so words at its bottom edge can't still be waiting to fade in.
      viewport={{ once: true, margin: inStudioPreview() ? "0px" : "-100px" }}
      transition={{ duration: 0.8, delay, ease: [0.215, 0.61, 0.355, 1] }}
    >
      {children}
    </m.div>
  );
}

// Blocks can be hidden from the editor's outline tree without deleting them.
function visibleBlocks(list: any[]): any[] {
  return (list || []).filter((b: any) => !b?.hidden);
}

function blockEditAttrs(block: any, idx: number) {
  const id = block?.id || `block-${idx}`;
  return { "data-fm-block": id, "data-block-id": id };
}

/** Rotate / size / see-through for one block at one screen size (3.0 phase 3), or nothing when unset. */
export function compositionLook(look: any): { transform?: string; opacity?: number } {
  const n = (v: any, lo: number, hi: number) => { const x = Number(v); return v === "" || v == null || !Number.isFinite(x) ? null : Math.max(lo, Math.min(hi, x)); };
  const rotate = n(look?.rotate, -45, 45), scale = n(look?.scale, 50, 150), opacity = n(look?.opacity, 10, 100);
  const parts = [rotate ? `rotate(${rotate}deg)` : "", scale != null && scale !== 100 ? `scale(${scale / 100})` : ""].filter(Boolean);
  return { ...(parts.length ? { transform: parts.join(" ") } : {}), ...(opacity != null && opacity !== 100 ? { opacity: opacity / 100 } : {}) };
}

function compositionResponsiveStyle(block: any): Record<string, any> {
  const desktop = block.grid?.desktop || {};
  return {
    ...compositionLook(block.responsive?.desktop),
    gridColumn: desktop.column ? `${desktop.column} / span ${desktop.span || 4}` : undefined,
    gridRow: desktop.row ? `${desktop.row} / span ${desktop.rowSpan || 1}` : undefined,
    zIndex: desktop.z || undefined,
    textAlign: block.responsive?.desktop?.align || undefined,
  };
}

function compositionBreakpointCss(blocks: any[], sectionId: string) {
  const safe = (value: any) => String(value || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const rules: string[] = [];
  const walk = (items: any[]) => (items || []).forEach(block => {
    const id = safe(block.id); if (!id) return;
    for (const [device, query] of [["tablet", UP_TO.tablet], ["mobile", UP_TO.mobile]] as const) {
      const grid = block.grid?.[device] || {}, responsive = block.responsive?.[device] || {};
      // !important: the desktop placement is an inline style, which would otherwise beat these rules.
      const body = [
        grid.column ? `grid-column:${grid.column} / span ${grid.span || 4}` : "",
        grid.row ? `grid-row:${grid.row} / span ${grid.rowSpan || 1}` : "",
        grid.z != null ? `z-index:${grid.z}` : "",
        responsive.align ? `text-align:${responsive.align}` : "",
        responsive.hidden ? "display:none" : "",
        ...Object.entries(compositionLook(responsive)).map(([k, v]) => `${k}:${v}`),
      ].filter(Boolean).map(rule => `${rule}!important`).join(";");
      if (body) rules.push(`@media ${query}{#section-${safe(sectionId)} [data-fm-block="${id}"]{${body}}}`);
    }
    walk(block.children || []);
  });
  walk(blocks); return rules.join("\n");
}

function CompositionBlock({ block, index = 0, depth = 0 }: any) {
  if (block.hidden || depth >= 3) return null;
  const attrs = blockEditAttrs(block, index);
  const style = compositionResponsiveStyle(block);
  if (block.type === "group") return (
    <div {...attrs} className="fm-composition-group" style={style}>
      {(block.children || []).map((child: any, i: number) => <CompositionBlock key={child.id || i} block={child} index={i} depth={depth + 1} />)}
    </div>
  );
  if (block.type === "image") return <figure {...attrs} className="fm-composition-block" style={style}>
    {block.imageUrl && <ResponsiveImage src={block.imageUrl} media={block[mediaKey("imageUrl")]} phone={phonePhoto(block, "imageUrl")} sizes="(min-width: 768px) 50vw, 100vw" alt={block.alt || ""} loading="lazy" className="w-full h-auto object-cover" />}
    {block.title && <figcaption data-theme-field="title">{block.title}</figcaption>}
  </figure>;
  if (block.type === "button") return <div {...attrs} className="fm-composition-block" style={style}><a href={siteHref(block.url)} className="inline-flex min-h-11 items-center border border-current px-5 py-3 font-bold" data-theme-field="text">{block.text || fb("CompositionSection.block.text")}</a></div>;
  return <div {...attrs} className="fm-composition-block space-y-3" style={style}>
    {block.title && <h3 className="text-2xl font-bold" data-theme-field="title">{block.title}</h3>}
    {block.body && <p className="leading-relaxed" data-theme-field="body">{block.body}</p>}
    {(block.children || []).map((child: any, i: number) => <CompositionBlock key={child.id || i} block={child} index={i} depth={depth + 1} />)}
  </div>;
}

export function CompositionSection({ settings }: any) {
  const blocks = resolveSharedBlocks(settings.items || settings.blocks || [], settings.__sharedBlocks || []);
  const columns = Math.max(1, Math.min(24, Number(settings.gridColumns) || 12));
  const breakpointCss = compositionBreakpointCss(blocks, settings.__sectionId);
  return <section style={bgStyle(settings)}>
    {breakpointCss && <style>{breakpointCss}</style>}
    <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
      {settings.title && <h2 className="text-3xl font-bold mb-8" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
      <div className="fm-composition-grid" data-studio-gap="gridGap" data-studio-gap-property="gap" style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: `${settings.gridGap ?? 24}px` }}>
        {blocks.map((block: any, index: number) => <CompositionBlock key={block.id || index} block={block} index={index} />)}
      </div>
    </div>
  </section>;
}

// ──────────────────────────────
// Per-section style helpers
// ──────────────────────────────

function hStyle(s: any) {
  return {
    ...(s.headingColor && { color: s.headingColor }),
    ...(s.headingSize && { fontSize: `${s.headingSize}px` }),
    ...(s.headingWeight && { fontWeight: s.headingWeight }),
    ...(s.textTransform && { textTransform: s.textTransform }),
    ...(s.letterSpacingOverride != null && s.letterSpacingOverride !== 0 && { letterSpacing: `${s.letterSpacingOverride}em` }),
    ...(s.lineHeightOverride != null && { lineHeight: s.lineHeightOverride }),
    // Gradient wins over solid headingColor when both are configured.
    ...textGradientStyle(s.headingGradientFrom, s.headingGradientTo),
  };
}

function bStyle(s: any) {
  return {
    ...(s.bodyColor && { color: s.bodyColor }),
    ...(s.lineHeightOverride != null && { lineHeight: s.lineHeightOverride }),
  };
}

function aClass(s: any) {
  return s.align === "left" ? "text-left" : s.align === "right" ? "text-right" : "text-center";
}

// Background: gradient > solid color > image > nothing
function bgStyle(s: any): Record<string, any> {
  if (s.bgGradientFrom && s.bgGradientTo) {
    return { background: `linear-gradient(${s.bgGradientDir || "to bottom"}, ${s.bgGradientFrom}, ${s.bgGradientTo})` };
  }
  if (s.bgColor) return { backgroundColor: s.bgColor };
  // Only one gradient end set: show it as a solid colour instead of nothing.
  if (s.bgGradientFrom || s.bgGradientTo) return { backgroundColor: s.bgGradientFrom || s.bgGradientTo };
  if (s.bgImageUrl) {
    return {
      // Library pictures read a screen-sized copy from --fm-bg-img (features/site/backgroundSources.ts).
      backgroundImage: backgroundImageValue(s),
      backgroundSize: s.bgImageSize || "cover",
      backgroundPosition: s.bgImagePosition || "center",
      backgroundRepeat: "no-repeat",
    };
  }
  return {};
}

// Spacing overrides (applied to the inner content container)
function spacingStyle(s: any) {
  return {
    ...(s.paddingTop != null && { paddingTop: `${s.paddingTop}px` }),
    ...(s.paddingBottom != null && { paddingBottom: `${s.paddingBottom}px` }),
    ...(s.paddingLeft != null && { paddingLeft: `${s.paddingLeft}px` }),
    ...(s.paddingRight != null && { paddingRight: `${s.paddingRight}px` }),
  };
}

// Container max-width: section setting (containerWidth) > content field (maxWidth) > default
const MW_MAP: Record<string, string> = {
  xs: "max-w-2xl",  narrow: "max-w-2xl",
  sm: "max-w-4xl",  normal: "max-w-4xl",
  md: "max-w-5xl",
  lg: "max-w-6xl",  wide: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-none",
  // In line with the words of the page the owner wrote (PageView.tsx sets --page-col). CSS `.fm-page-col`.
  page: "fm-page-col",
};

function mw(s: any, fallback = "max-w-7xl"): string {
  return MW_MAP[s.containerWidth] || MW_MAP[s.maxWidth] || fallback;
}

// Button overrides (spread on top of default button style)
function btnS(s: any): Record<string, any> {
  const r: Record<string, any> = {};
  const st = s.btnStyle;
  if (st === "outline") {
    r.backgroundColor = "transparent";
    r.border = `1.5px solid ${s.btnBg || "currentColor"}`;
    r.color = s.btnText || s.btnBg || "inherit"; // never the words of the filled button: they could vanish
  } else if (st === "ghost") {
    r.backgroundColor = "transparent";
    r.border = "none";
    r.color = s.btnText || s.btnBg || "inherit";
  } else {
    if (s.btnBg) r.backgroundColor = s.btnBg;
    if (s.btnText) r.color = s.btnText;
    if (st === "solid") r["--own-solid"] = 1; // filled even where the whole website's buttons are outlined (buttonStyleEverywhere.ts)
  }
  // A starter's own corners are drawn with !important; `--own-corner` is where they give way (templateStyles.ts).
  if (s.btnRadius != null) r.borderRadius = r["--own-corner"] = `${s.btnRadius}px`;
  // It was a switch once, so parts saved before keep `true`.
  if (s.btnUppercase != null && s.btnUppercase !== "") r.textTransform = r["--own-case"] = s.btnUppercase && s.btnUppercase !== "none" ? "uppercase" : "none";
  return r;
}

/** "Follows the mouse" for a button drawn by class: it leans a third of the way to the pointer, and back when it leaves. */
const leanBack = (e: any) => { e.currentTarget.style.translate = ""; };
const lean = (e: any) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = e.currentTarget, box = el.getBoundingClientRect(), [x, y] = getComputedStyle(el).translate.split(" ").map(n => parseFloat(n) || 0); // where it is now, mid-way included
  el.style.translate = `${((e.clientX - box.left - box.width / 2 + x) * MAGNETIC_PULL).toFixed(1)}px ${((e.clientY - box.top - box.height / 2 + (y || 0)) * MAGNETIC_PULL).toFixed(1)}px`;
};
/** Everything a part's Buttons settings do to a button drawn by class: spread it on the button. */
const btnP = (s: any, style = btnS(s)) => (s.btnMagnetic ? { style: { transition: "translate .2s ease-out", ...style }, onMouseMove: lean, onMouseLeave: leanBack } : { style });

/** The second button beside a part's button: the same corners and letters, its own quieter colours. */
const btnShape = (s: any) => btnS({ btnRadius: s.btnRadius, btnUppercase: s.btnUppercase });
/** An opening whose button is a plain link: a colour or an outline picked in Buttons draws it as a button. */
function linkS(s: any): Record<string, any> {
  const r = btnS(s), box = s.btnBg || s.btnStyle === "outline" || s.btnStyle === "solid";
  if (!box) return s.btnMagnetic ? { display: "inline-flex", ...r } : r; // words in a line can't be moved
  if (!r.backgroundColor) r.backgroundColor = "var(--btn-bg, var(--accent))";
  return { color: "var(--btn-text, var(--on-accent))", border: "none", padding: "0 22px", minHeight: 48, display: "inline-flex", alignItems: "center", textDecoration: "none", ...r };
}

// ──────────────────────────────
// Magnetic button — small cursor-tracking spring-physics wrapper used by any
// section's primary CTA button when settings.btnMagnetic is true. Renders a
// plain <button> with zero motion overhead when `magnetic` is falsy.
// ──────────────────────────────

const MAGNETIC_SPRING = { damping: 15, stiffness: 150, mass: 0.6 };
const MAGNETIC_PULL = 0.35; // fraction of cursor offset the button translates by

function MagneticButton({ magnetic, children, className, style, onClick, ...rest }: any) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, MAGNETIC_SPRING);
  const springY = useSpring(y, MAGNETIC_SPRING);

  if (!magnetic) {
    return (
      <button className={className} style={style} onClick={onClick} {...rest}>
        {children}
      </button>
    );
  }

  const handleMouseMove = (e: any) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - (rect.left + rect.width / 2);
    const offsetY = e.clientY - (rect.top + rect.height / 2);
    x.set(offsetX * MAGNETIC_PULL);
    y.set(offsetY * MAGNETIC_PULL);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <m.button
      ref={ref}
      className={className}
      style={{ ...style, x: springX, y: springY }}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      {children}
    </m.button>
  );
}

// ──────────────────────────────
// Styled image — applies the optional per-field image style companion keys
// (`${fieldKey}__fit`, `__focalX`/`__focalY`, `__filter`, `__overlayColor`/
// `__overlayOpacity`, `__hoverZoom`) written by the editor's "Image style"
// panel (ThemeEditorExtensions.tsx `ImageStyleControls`). `settings` is
// whichever record owns the field — section settings for a section-level
// `imageUrl`, or the block/slide object for a block-level one. Renders a
// plain, behavior-preserving `<img>` (wrapped in a sizing div) when none of
// the companion keys are set.
// ──────────────────────────────

function StyledImage({ src, alt = "", settings, fieldKey, className = "", imgClassName = "", loading, decoding, fetchPriority, sizes }: any) {
  if (!src) return null;
  const s = settings || {};
  const k = (suffix: string) => `${fieldKey}__${suffix}`;
  const fit = s[k("fit")] || "cover";
  const filter = imageFilterCss(s[k("filter")]);
  const objectPosition = imageObjectPositionFromFocal(s[k("focalX")], s[k("focalY")]);
  const overlayColor = s[k("overlayColor")];
  const overlayOpacity = s[k("overlayOpacity")] ?? 0;
  const hoverZoom = !!s[k("hoverZoom")];
  // "How close" (100 = the whole crop): the photo grows from the spot that must stay in view.
  const close = Number(s[k("zoom")]) > 100 ? Math.min(300, Number(s[k("zoom")])) / 100 : 0;

  return (
    <div data-crop="" className={`relative w-full h-full ${hoverZoom ? "group overflow-hidden" : close ? "overflow-hidden" : ""} ${className}`}>
      <ResponsiveImage
        src={src}
        media={s[k("media")]}
        phone={phonePhoto(s, fieldKey)}
        sizes={sizes}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        className={`w-full h-full ${hoverZoom ? "transition-transform duration-500 group-hover:scale-110" : ""} ${imgClassName}`}
        style={{ objectFit: fit, objectPosition, ...(filter ? { filter } : {}), ...(close ? { transform: `scale(${close})`, transformOrigin: objectPosition } : {}) }}
      />
      {overlayColor && overlayOpacity > 0 && (
        <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: overlayColor, opacity: overlayOpacity }} />
      )}
    </div>
  );
}

// ──────────────────────────────
// HERO
// ──────────────────────────────

export function HeroSection({ settings, onCtaClick, enableAnimations }: any) {
  const name = useShopName();
  const heightCls =
    settings.height === "full"
      ? "h-screen min-h-[600px]"
      : settings.height === "medium"
      ? "h-[70vh] min-h-[480px]"
      : settings.height === "small"
      ? "h-[50vh] min-h-[320px]"
      : "h-screen min-h-[600px]";

  return (
    <section
      className={`relative w-full ${heightCls} flex items-center overflow-hidden ${
        settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center"
      }`}
      style={{ backgroundColor: settings.backgroundColor || "var(--bg-color, #000)", ...bgStyle(settings) }}
    >
      {settings.imageUrl && (
        <div className="absolute inset-0">
          <StyledImage src={settings.imageUrl} alt="" settings={settings} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" />
        </div>
      )}
      <div className="absolute inset-0" style={{ backgroundColor: "rgb(var(--overlay-rgb))", opacity: settings.overlayOpacity ?? 0.5 }} />
      <div
        className={`relative z-10 px-6 ${mw(settings, "max-w-3xl")} ${
          settings.align === "left" ? "text-left" : settings.align === "right" ? "text-right" : "text-center"
        }`}
      >
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && (
            <p
              className="text-[10px] tracking-[0.3em] font-bold uppercase mb-4"
              style={{ color: settings.eyebrowColor || settings.accentColor || "var(--accent, #e8402a)" }}
              data-theme-field="eyebrow"
            >
              {settings.eyebrow}
            </p>
          )}
          <h1
            className="text-4xl md:text-6xl font-black tracking-tight uppercase mb-6 leading-none text-white"
            style={{ ...(settings.titleItalic ? { fontStyle: "italic" } : {}), ...hStyle(settings) }}
            data-theme-field="title"
          >
            {settings.title ?? fb("HeroSection.title", name)}
          </h1>
          <p
            className="text-sm md:text-md tracking-[0.3em] font-medium text-white/70 uppercase mb-10"
            style={bStyle(settings)}
            data-theme-field="subtitle"
          >
            {settings.subtitle ?? fb("HeroSection.subtitle")}
          </p>
          <div className={`flex flex-wrap items-center gap-4 ${
            settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center"
          }`}>
            <MagneticButton
              magnetic={!!settings.btnMagnetic}
              onClick={() => {
                const url = settings.ctaUrl;
                if (!url) { onCtaClick?.(); return; }
                if (/^https?:\/\//i.test(url)) { window.open(url, "_blank", "noopener"); return; }
                // Site-relative URLs need the GitHub Pages sub-path prefix.
                const base = ROUTER_BASENAME;
                window.location.assign(keepPreviewParam(url.startsWith("/") ? base + url : url));
              }}
              className={`px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase ${
                settings.hoverEffect ? hoverEffectClassName(settings.hoverEffect) : "hover:scale-105 transition-transform"
              }`}
              style={{ backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) }}
            >
              <span data-theme-field="ctaText">{settings.ctaText ?? fb("HeroSection.ctaText")}</span>
            </MagneticButton>
            {/* A second button with nowhere to go is a dead click: shoppers see it once it has a link
                (the Studio preview keeps showing it so the owner can see where to add one). */}
            {settings.secondaryCtaText && (settings.secondaryCtaUrl || inStudioPreview()) && (
              <button type="button" onClick={() => followBannerLink(settings.secondaryCtaUrl)} className="px-8 py-3.5 rounded-full border border-white/30 text-[10px] tracking-[0.3em] font-semibold uppercase hover:bg-white/10 transition-colors text-white">
                <span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span>
              </button>
            )}
            {settings.metaText && (
              <span className="text-xs text-white/60" data-theme-field="metaText">{settings.metaText}</span>
            )}
          </div>
        </AnimationContainer>
      </div>
      {settings.sideImageUrl && (
        <div
          className="hidden lg:block absolute right-[8%] top-1/2 -translate-y-1/2 z-10 w-[280px] rounded-[2px] overflow-hidden shadow-[0_30px_60px_rgba(0,0,0,0.5)]"
          style={{ aspectRatio: "4 / 5", transform: "translateY(-50%) rotate(-2deg)" }}
        >
          <StyledImage src={settings.sideImageUrl} alt="" settings={settings} fieldKey="sideImageUrl" sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" />
        </div>
      )}
    </section>
  );
}

// ──────────────────────────────
// IMAGE BANNER
// ──────────────────────────────

const BANNER_HEIGHTS: Record<string, string> = {
  small: "min-h-[360px] md:min-h-[420px]",
  medium: "min-h-[480px] md:min-h-[560px]",
  large: "min-h-[580px] md:min-h-[720px]",
  full: "min-h-screen",
};

const BANNER_POSITIONS: Record<string, string> = {
  "top-left": "items-start justify-start",
  "top-center": "items-start justify-center",
  "top-right": "items-start justify-end",
  "center-left": "items-center justify-start",
  "center-center": "items-center justify-center",
  "center-right": "items-center justify-end",
  "bottom-left": "items-end justify-start",
  "bottom-center": "items-end justify-center",
  "bottom-right": "items-end justify-end",
};

/** Where a "Behind the words only" shade comes from: dark where the words sit, clear across the rest of the photo. */
const BANNER_FADE: Record<string, string> = {
  "top-left": "linear-gradient(160deg, SHADE 0%, CLEAR 60%)",
  "top-center": "linear-gradient(180deg, SHADE 0%, CLEAR 60%)",
  "top-right": "linear-gradient(200deg, SHADE 0%, CLEAR 60%)",
  "center-left": "linear-gradient(90deg, SHADE 0%, CLEAR 65%)",
  "center-center": "radial-gradient(ellipse at center, SHADE 0%, CLEAR 70%)",
  "center-right": "linear-gradient(270deg, SHADE 0%, CLEAR 65%)",
  "bottom-left": "linear-gradient(0deg, SHADE 0%, CLEAR 72%)",
  "bottom-center": "linear-gradient(0deg, SHADE 0%, CLEAR 72%)",
  "bottom-right": "linear-gradient(0deg, SHADE 0%, CLEAR 72%)",
};

/** The banner's shade: an even layer over the whole photo (the default) or a fade behind the words only. */
export function bannerShadeStyle(settings: any): CSSProperties {
  const opacity = settings.overlayOpacity ?? 0.4;
  if (settings.overlayStyle !== "fade") return { backgroundColor: "rgb(var(--overlay-rgb, 0, 0, 0))", opacity };
  // The fade is the colour behind the words (the section's colour scheme), so light words get a dark fade and dark
  // words a light one: pick Studio › the section › Colour scheme to choose which.
  const strength = Math.round(Math.min(0.9, opacity * 1.8) * 100);
  const fade = BANNER_FADE[settings.contentPosition] || BANNER_FADE["center-center"];
  return { backgroundImage: fade.replace("SHADE", `color-mix(in srgb, var(--bg-color, #000000) ${strength}%, transparent)`).replace("CLEAR", "transparent") };
}

/** A product with no photo shows the shop's stand-in picture (Studio › Style, `placeholderImageUrl`), as
 *  the shop grid and the product page do, never an empty box. */
function NoPhoto({ title }: { title?: string }) {
  return <img src={placeholderImage(useSectionDesign())} alt={title || ""} loading="lazy" decoding="async" className="w-full h-full object-cover" />;
}

const inStudioPreview = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";
/** Empty sections show a "how to fill me" sample only in the Studio preview — shoppers never see sample content. */
const sampleInPreview = <T,>(items: T[], sample: T[]): T[] => (items.length ? items : inStudioPreview() ? sample : []);
const sampleHtml = (html: string | undefined, sample: string) => html || (inStudioPreview() ? sample : "");

function followBannerLink(url: string | undefined, fallback?: () => void) {
  if (!url) return fallback?.();
  if (/^https?:\/\//i.test(url)) return window.open(url, "_blank", "noopener");
  const base = ROUTER_BASENAME;
  window.location.assign(keepPreviewParam(url.startsWith("/") ? base + url : url));
}

export function ImageBannerSection({ settings, onCtaClick, enableAnimations }: any) {
  const position = BANNER_POSITIONS[settings.contentPosition] || BANNER_POSITIONS["center-center"];
  const textAlign = settings.textAlign || "center";
  const textAlignClass = textAlign === "left" ? "text-left" : textAlign === "right" ? "text-right" : "text-center";
  const imageAlt = settings.imageAlt || "";
  // Words on a rounded card (2 December 2026, Salon option C): the words sit on a card in the page colour over the photo;
  // on phones the photo becomes a rounded picture with the words under it.
  const card = settings.wordsOnCard === true;
  // Opening a home page, the banner's words are the page's one main heading (sectionRender `__mainHeading`).
  const Title = settings.__mainHeading ? "h1" : "h2";
  const ink = card ? "" : "text-white";
  // Opening the page, the photo is the first thing seen (and what Google times), so it loads first instead of waiting.
  const first = settings.__mainHeading ? { loading: "eager", fetchPriority: "high" } as const : { loading: "lazy" } as const;
  return (
    <section
      className={`relative flex overflow-hidden ${BANNER_HEIGHTS[settings.height] || BANNER_HEIGHTS.large}${card ? " fm-banner-cardmode" : ""}`}
      style={{ backgroundColor: settings.backgroundColor || (card ? "var(--bg-color)" : "var(--surface-2, #171717)") }}
    >
      {settings.imageUrl ? (
        <>
          <div className={`fm-banner-photo ${settings.mobileImageUrl ? "absolute inset-0 hidden md:block" : "absolute inset-0"}`}>
            <StyledImage src={settings.imageUrl} alt={imageAlt} settings={settings} fieldKey="imageUrl" {...first} decoding="async" />
          </div>
          {settings.mobileImageUrl && (
            <div className="fm-banner-photo absolute inset-0 md:hidden">
              <StyledImage src={settings.mobileImageUrl} alt={imageAlt} settings={settings} fieldKey="mobileImageUrl" {...first} decoding="async" />
            </div>
          )}
        </>
      ) : inStudioPreview() ? (
        // Owner guidance: shown in the Studio preview only, never to shoppers.
        <div className="absolute inset-0 grid place-items-center text-xs font-bold uppercase tracking-[0.25em] text-white/40">
          Add a banner image
        </div>
      ) : null}
      <div className="fm-banner-shade absolute inset-0" style={card ? undefined : bannerShadeStyle(settings)} />
      <div className={`fm-banner-words relative z-10 flex w-full p-6 md:p-12 ${position}`}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`${card ? "fm-banner-card" : mw(settings, "max-w-2xl")} ${textAlignClass} ${ink}`}>
            {settings.eyebrow && (
              <p className={card ? "fm-banner-card-eyebrow" : "mb-4 text-[10px] font-bold uppercase tracking-[0.3em]"} style={{ color: settings.accentColor || "currentColor" }} data-theme-field="eyebrow">
                {settings.eyebrow}
              </p>
            )}
            <Title className={card ? "fm-banner-card-title" : "text-4xl font-black leading-none tracking-tight md:text-6xl"} style={hStyle(settings)} data-theme-field="title">
              {settings.title ?? fb("ImageBannerSection.title")}
            </Title>
            {settings.body && <p className={card ? "fm-banner-card-body" : "mt-5 text-base leading-relaxed text-white/80 md:text-lg"} style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
            {(settings.ctaText || settings.secondaryCtaText) && (
              <div className={`${card ? "fm-banner-card-btns " : ""}mt-8 flex flex-wrap gap-3 ${textAlign === "left" ? "justify-start" : textAlign === "right" ? "justify-end" : "justify-center"}`}>
                {settings.ctaText && (
                  <button type="button" onClick={() => followBannerLink(settings.ctaUrl, onCtaClick)} className={card ? "fm-banner-card-btn store-btn-primary" : "min-h-11 px-7 py-3 text-[10px] font-bold uppercase tracking-[0.2em]"} {...btnP(settings, card ? undefined : { backgroundColor: settings.accentColor || "var(--btn-bg, #fff)", color: "var(--btn-text, #000)", ...btnS(settings) })}>
                    <span data-theme-field="ctaText">{settings.ctaText}</span>
                  </button>
                )}
                {settings.secondaryCtaText && (
                  <button type="button" onClick={() => followBannerLink(settings.secondaryCtaUrl)} className={card ? "fm-banner-card-link" : "min-h-11 border border-white/70 px-7 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10"}>
                    <span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// FEATURE GRID
// ──────────────────────────────

export function FeatureGridSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = settings.columns ?? 3;
  const textAlign = aClass(settings);
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`mb-10 ${textAlign}`}>
            <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">
              {settings.title ?? fb("FeatureGridSection.title")}
            </h2>
            {settings.subtitle && (
              <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
            )}
          </div>
        </AnimationContainer>
        <div className="fm-features grid gap-6" style={{ "--feature-cols": cols } as CSSProperties}>
          {sampleInPreview(items, [{ title: "Feature One", description: "Describe your value." }]).map((item: any, idx: number) => (
            <AnimationContainer key={idx} enabled={enableAnimations} delay={idx * 0.1}>
              <div {...blockEditAttrs(item, idx)} className="p-6 bg-white/[0.03] border border-white/10 rounded-2xl">
                {item.icon && <div className="text-3xl mb-3">{item.icon}</div>}
                <h3 className="text-sm font-bold uppercase text-white" style={bStyle(settings)} data-theme-field="title">{item.title}</h3>
                <p className="text-xs text-white/50 mt-2" style={bStyle(settings)} data-theme-field="description">{item.description}</p>
              </div>
            </AnimationContainer>
          ))}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// NEWSLETTER
// ──────────────────────────────

export function NewsletterSection({ settings, enableAnimations }: any) {
  // "Words left, form right" (Gallery's Limestone Plinth, 2 December 2026): one slim strip between hairlines on computers.
  const design = useSectionDesign();
  const large = settings.layout === "large", split = large || settings.layout === "split";
  const textAlign = split ? "text-left" : aClass(settings);
  return (
    <section className={`border-t border-white/5 bg-white/[0.02]${split ? " fm-news-split" : ""}${large ? " fm-news-large" : ""}`} style={bgStyle(settings)}>
      <div className="py-24 px-6 mx-auto" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`${split ? mw(settings, large ? "max-w-none" : "max-w-6xl") : mw(settings, "max-w-xl")} mx-auto space-y-8 ${textAlign}${split ? " fm-news-split-row" : ""}`}>
            <div className="space-y-3">
              <h2 className={large ? "fm-news-large-title" : "text-2xl font-bold tracking-tight uppercase text-white"} style={hStyle(settings)} data-theme-field="title">
                {settings.title ?? fb("NewsletterSection.title")}
              </h2>
              <WelcomeLine design={design} style={bStyle(settings)} />
              <p className={`text-xs text-white/40 leading-relaxed ${split ? "fm-news-split-line" : "tracking-widest"}`} style={bStyle(settings)}>
                <span data-theme-field="description">
                  {settings.description ?? fb("NewsletterSection.description")}
                </span>
              </p>
            </div>
            <NewsletterForm settings={settings} type="NewsletterSection" source="website-section" />
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// FOLLOW US (the shop's social accounts, from Settings › General › Social media)
// ──────────────────────────────

export function FollowUsSection({ settings, enableAnimations }: any) {
  const links = useShopSocial();
  const preview = inStudioPreview();
  if (!links.length && !preview) return null;
  const textAlign = aClass(settings);
  const size = Math.min(48, Math.max(16, Number(settings.iconSize) || 24));
  const showNames = settings.showNames === true;
  const justify = settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center";
  return (
    <section style={bgStyle(settings)}>
      <div className="py-16 px-6 mx-auto" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`${mw(settings, "max-w-3xl")} mx-auto space-y-6 ${textAlign}`}>
            {(settings.title ?? fb("FollowUsSection.title")) && (
              <h2 className="text-2xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">
                {settings.title ?? fb("FollowUsSection.title")}
              </h2>
            )}
            {settings.description && (
              <p className="text-sm text-white/60 leading-relaxed" style={bStyle(settings)} data-theme-field="description">{settings.description}</p>
            )}
            {links.length ? (
              <ul className={`fm-follow-us flex flex-wrap items-center gap-3 ${justify}`} role="list">
                {links.map((l) => (
                  <li key={l.key}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer me" data-social={l.key} title={l.name}
                      aria-label={showNames ? undefined : l.name}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-white/75 transition-colors hover:text-white"
                      style={{ color: settings.iconColor || undefined }}>
                      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d={l.path} /></svg>
                      {showNames && <span className="text-sm font-semibold" style={bStyle(settings)}>{l.name}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              // Studio preview only (never shoppers): a note for the owner, so it isn't Text & labels wording.
              <p className="text-xs text-white/50">Your social media icons show here. Add your accounts in Settings › Your shop › Social media.</p>
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// TESTIMONIALS
// ──────────────────────────────

export function TestimonialsSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const textAlign = aClass(settings);
  // "Columns" and "One at a time, very large" (stage 6, 24 December 2026): the words themselves, no boxes, on the page's own grid.
  if (settings.layout === "columns" || settings.layout === "huge") {
    const title = settings.title ?? fb("TestimonialsSection.title"), shown = sampleInPreview(items, [{ quote: "An incredible independent shop.", author: "Customer" }]);
    return (
      <section className={`fm-kind fm-kind-${settings.layout}`} style={bgStyle(settings)}>
        <div data-studio-spacing="" style={spacingStyle(settings)}>
          <AnimationContainer enabled={enableAnimations}>
            {(title || settings.subtitle) && <div className={`fm-kind-head ${textAlign}`}>
              {title && <h2 className="fm-plain-head" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
              {settings.subtitle && <p style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            </div>}
            <div className={`fm-kind-list ${textAlign}`} style={{ "--fm-kind-cols": Math.min(3, shown.length) } as any}>
              {shown.map((item: any, idx: number) => (
                <figure key={item.id || idx} {...blockEditAttrs(item, idx)} className={hoverEffectClassName(settings.hoverEffect)} style={hoverEffectGlowStyle(settings.hoverEffect, settings.accentColor)}>
                  <blockquote style={settings.layout === "huge" ? hStyle(settings) : bStyle(settings)}><span data-theme-field="quote">{item.quote}</span></blockquote>
                  {(item.author || item.role) && <figcaption style={bStyle(settings)}>
                    {item.author && <span data-theme-field="author">{item.author}</span>}
                    {item.role && <span className="fm-muted" data-theme-field="role">{item.role}</span>}
                  </figcaption>}
                </figure>
              ))}
            </div>
          </AnimationContainer>
        </div>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`mb-8 ${textAlign}`}>
            <h2 className="text-3xl font-bold tracking-tight uppercase leading-tight text-white" style={hStyle(settings)} data-theme-field="title">
              {settings.title ?? fb("TestimonialsSection.title")}
            </h2>
            {settings.subtitle && (
              <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
            )}
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {sampleInPreview(items, [{ quote: "An incredible independent shop.", author: "Customer" }]).map((item: any, idx: number) => (
              <div
                key={idx}
                {...blockEditAttrs(item, idx)}
                className={`p-6 bg-white/[0.03] rounded-2xl border border-white/10 ${hoverEffectClassName(settings.hoverEffect)}`}
                style={hoverEffectGlowStyle(settings.hoverEffect, settings.accentColor)}
              >
                <p className="text-white/70 text-lg leading-relaxed font-light" style={bStyle(settings)}>"<span data-theme-field="quote">{item.quote}</span>"</p>
                <p className="text-white/40 text-xs mt-4 uppercase tracking-widest" style={bStyle(settings)}><span data-theme-field="author">{item.author}</span></p>
                {item.role && <p className="text-white/30 text-[10px] mt-1" style={bStyle(settings)}><span data-theme-field="role">{item.role}</span></p>}
              </div>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// FAQ
// ──────────────────────────────

export function FAQSection({ settings, enableAnimations }: any) {
  const items = sampleInPreview(visibleBlocks(settings.items || settings.blocks || []), [{ question: "Sample question?", answer: "Sample answer." }]) as FaqItem[];
  const [query, setQuery] = useState("");
  const searchId = useId();
  // Help centre (gap list 29): topics, a search box, an address per question and an FAQPage for search engines.
  const anchors = faqAnchors(items);
  const anchorOf = new Map(items.map((item, idx) => [item, anchors[idx]]));
  const indexOf = new Map(items.map((item, idx) => [item, idx]));
  const groups = groupFaq(filterFaq(items, query));
  const ld = inStudioPreview() ? null : faqJsonLd(items);
  // Studio shows the link with nowhere to go yet, so it can be set; a sample shop (demo.html) never does.
  const contactUrl = settings.contactUrl || (inStudioPreview() && !(window as any).__studioPreviewOnly ? "#" : "");
  useEffect(() => {
    const id = typeof window !== "undefined" ? decodeURIComponent(window.location.hash.slice(1)) : "";
    if (!id.startsWith("faq-")) return;
    const el = document.getElementById(id);
    if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: "start" }); }
  }, []);
  // A side photo (Larder's Berry Market design): the title and photo on the left, the questions on the right.
  const side = Boolean(settings.imageUrl);
  // "Ruled" (23 December 2026): the heading on the left at reading size, the questions between thin lines on the right.
  const ruledFaq = settings.layout === "ruled";
  return (
    <section className={ruledFaq ? "fm-faq-ruled" : undefined} style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings, side ? "max-w-6xl" : "max-w-4xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={side ? "fm-faq-side" : ruledFaq ? "fm-faq-cols" : undefined}>
          <div className={side ? "fm-faq-aside" : undefined}>
          <div className="mb-8">
            <h2 className={ruledFaq ? "fm-plain-head" : "text-3xl font-bold tracking-tight uppercase leading-tight text-white"} style={hStyle(settings)} data-theme-field="title">
              {settings.title ?? fb("FAQSection.title")}
            </h2>
            {settings.subtitle && (
              <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
            )}
          </div>
          {side && (
            <div className="fm-faq-photo">
              <StyledImage fieldKey="imageUrl" settings={settings} src={settings.imageUrl} alt={settings.imageAlt || ""} sizes="(min-width: 768px) 40vw, 100vw" />
            </div>
          )}
          </div>
          <div className={side ? "fm-faq-list" : undefined}>
          {settings.showSearch && (
            <div className="mb-6">
              <label htmlFor={searchId} className="sr-only">{settings.searchPlaceholder ?? fb("FAQSection.searchPlaceholder")}</label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={settings.searchPlaceholder ?? fb("FAQSection.searchPlaceholder")}
                className="w-full min-h-11 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-sm text-white"
                style={bStyle(settings)}
                data-theme-field="searchPlaceholder"
              />
            </div>
          )}
          <div className={ruledFaq ? undefined : "space-y-8"} aria-live="polite">
            {groups.map((group) => (
              <div key={group.group || "_"} className={ruledFaq ? undefined : "space-y-3"}>
                {group.group && <h3 className="text-lg font-bold text-white" style={hStyle(settings)}>{group.group}</h3>}
                {group.items.map((item: any) => {
                  const idx = indexOf.get(item) ?? 0;
                  return (
                    <details key={anchorOf.get(item)} id={anchorOf.get(item)} {...blockEditAttrs(item, idx)} className={ruledFaq ? "fm-faq-line" : "bg-white/[0.03] border border-white/10 rounded-xl p-4"}>
                      <summary className={`fm-faq-q cursor-pointer ${ruledFaq ? "" : "text-sm font-bold text-white"}`} style={bStyle(settings)} data-theme-field="question">{item.question}</summary>
                      <p className={ruledFaq ? "fm-faq-a" : "text-white/60 text-sm mt-3"} style={bStyle(settings)} data-theme-field="answer">{item.answer}</p>
                    </details>
                  );
                })}
              </div>
            ))}
            {!groups.length && query.trim() && (
              <p className="text-white/60 text-sm" style={bStyle(settings)} data-theme-field="noMatchText">{settings.noMatchText ?? fb("FAQSection.noMatchText")}</p>
            )}
          </div>
          {contactUrl && (
            <p className="mt-8 text-sm">
              <a href={siteHref(contactUrl)} className="underline text-white/80" style={bStyle(settings)} data-theme-field="contactText">{settings.contactText ?? fb("FAQSection.contactText")}</a>
            </p>
          )}
          </div>
          </div>
          {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(ld) }} />}
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// TEXT CONTENT
// ──────────────────────────────

export function TextContentSection({ settings, enableAnimations }: any) {
  const textAlign = aClass(settings);
  const hasHtml = settings.content && /<[a-z][\s\S]*>/i.test(settings.content);
  return (
    <section style={bgStyle(settings)}>
      <div className={`fm-words-col py-24 px-6 mx-auto ${mw(settings, "max-w-4xl")} ${textAlign}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className="space-y-5">
            {settings.eyebrow && (
              <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50" style={bStyle(settings)} data-theme-field="eyebrow">
                {settings.eyebrow}
              </p>
            )}
            {settings.title && (
              <h2 className="text-3xl font-bold tracking-tight uppercase leading-tight text-white" style={hStyle(settings)} data-theme-field="title">
                {settings.title}
              </h2>
            )}
            {settings.subtitle && (
              <p className="text-lg text-white/70 leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
            )}
            {settings.content && (
              hasHtml ? (
                <div className="prose prose-invert max-w-none" data-theme-field="content" style={bStyle(settings)} dangerouslySetInnerHTML={{ __html: settings.content }} />
              ) : (
                <p className="text-white/60 text-lg leading-relaxed font-light" style={bStyle(settings)}>{settings.content}</p>
              )
            )}
            {!settings.title && !settings.content && inStudioPreview() && (
              <p className="text-white/60 text-lg leading-relaxed font-light">Add your mission statement or store introduction here.</p>
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// IMAGE WITH TEXT
// ──────────────────────────────

export function ImageWithTextSection({ settings, enableAnimations }: any) {
  const sc = useSectionCopy();
  const reverse = settings.layout === "text-left";
  const design = useSectionDesign() || {};
  // "Photo to the edge" (Gallery's Limestone Plinth, 2 December 2026): the photo fills half the screen to its edge, the
  // words sit on a soft panel beside it with up to three short facts and an outlined button. Colours are theme tokens.
  // "Accent panel" (Warehouse's Pure White Index, 2 December 2026): a square photo beside a panel in the accent colour,
  // a small line at its top, the headline and words at its foot and a button in the page colours. The photo can step
  // aside on phones. Colours are theme tokens, CSS `.fm-iwt-panel*`.
  // "quote" (Commission's Walnut Portfolio, 2 December 2026): a rounded photo beside a large quote in the heading font's
  // italics, the small line under it as who said it, then the words. "cta": a rounded box in the accent colour, the
  // headline and a line on the left and the button on the right, no photo. Colours are theme tokens, CSS `.fm-iwt-q*`
  // and `.fm-iwt-cta*`.
  if (settings.design === "quote") {
    return (
      <section className={`fm-iwt-q${reverse ? " fm-iwt-q-flip" : ""}`} style={bgStyle(settings)}>
        <div className={`fm-iwt-q-in mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-iwt-q-photo" data-photo-frame="">
            {settings.imageUrl ? (
              <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 45vw, 100vw" alt={settings.imageAlt || ""} />
            ) : (
              <div className="fm-split-empty">{sc("sectionNoImage")}</div>
            )}
          </div>
          <AnimationContainer enabled={enableAnimations}>
            <blockquote className="fm-iwt-q-words">
              <p className="fm-iwt-q-quote" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</p>
              {settings.eyebrow && <footer className="fm-iwt-q-who" data-theme-field="eyebrow">{settings.eyebrow}</footer>}
              {settings.body && <p className="fm-iwt-q-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
              {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-mc-link" {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
            </blockquote>
          </AnimationContainer>
        </div>
      </section>
    );
  }
  // "over" (finishing touches, 24 December 2026): a wide photo with the words on a card laid over its side. CSS `.fm-iwt-o*`.
  if (settings.design === "over") {
    return (
      <section style={bgStyle(settings)}>
        <div className={`fm-iwt-o${reverse ? " fm-iwt-o-flip" : ""} mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-iwt-o-photo" data-photo-frame="">
            {settings.imageUrl ? (
              <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 65vw, 100vw" alt={settings.imageAlt || ""} />
            ) : (
              <div className="fm-split-empty">{sc("sectionNoImage")}</div>
            )}
          </div>
          <div className="fm-iwt-o-card">
            <AnimationContainer enabled={enableAnimations}>
              {settings.eyebrow && <p className="fm-iwt-o-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              <h2 className="fm-iwt-o-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</h2>
              <p className="fm-iwt-o-body" style={bStyle(settings)} data-theme-field="body">{settings.body ?? fb("ImageWithTextSection.body")}</p>
              {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-iwt-o-link" {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
            </AnimationContainer>
          </div>
        </div>
      </section>
    );
  }
  if (settings.design === "cta") {
    return (
      <section className="fm-iwt-cta" style={bgStyle(settings)}>
        <div className={`fm-iwt-cta-in mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-iwt-cta-box">
            <div className="fm-iwt-cta-words">
              <h2 className="fm-iwt-cta-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</h2>
              {settings.body && <p className="fm-iwt-cta-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
            </div>
            {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-iwt-cta-btn" {...btnP(settings)}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
          </div>
        </div>
      </section>
    );
  }
  // "wide" (25 December 2026): a wide photo from the page's side and the words in a slim column at its foot. CSS `.fm-iwt-w*`.
  if (settings.design === "wide") {
    // `bandWords: "apart"`: the headline at the top of the column, the rest at its foot.
    const split = settings.bandWords === "apart";
    return (
      <section style={bgStyle(settings)}>
        <div className={`fm-iwt-w${split ? " fm-iwt-w-apart" : ""}${reverse ? " fm-iwt-w-flip" : ""}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-iwt-w-photo" data-photo-frame="">
            {settings.imageUrl ? (
              <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 60vw, 100vw" alt={settings.imageAlt || ""} />
            ) : (
              <div className="fm-split-empty">{sc("sectionNoImage")}</div>
            )}
          </div>
          <div className="fm-iwt-w-words">
            <AnimationContainer enabled={enableAnimations}>
              {settings.eyebrow && <p style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              <h2 className="fm-iwt-w-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</h2>
              {settings.subtitle && <p className="fm-iwt-w-sub" data-theme-field="subtitle">{settings.subtitle}</p>}
              <p className="fm-iwt-w-body" style={bStyle(settings)} data-theme-field="body">{settings.body ?? fb("ImageWithTextSection.body")}</p>
              {settings.note && <p className="fm-iwt-w-note" data-theme-field="note">{settings.note}</p>}
              {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className={settings.linkStyle === "button" ? "fm-page-btn fm-iwt-w-btn" : "fm-names-more"} {...btnP(settings, settings.linkStyle === "button" ? undefined : linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
            </AnimationContainer>
          </div>
        </div>
      </section>
    );
  }
  if (settings.design === "panel" || settings.design === "band") {
    // "band" (2 December 2026, Salon option C): the panel edge to edge, words and photo half each, the words' line
    // breaks kept (a list of what's included reads one line each).
    // `bandWords: "apart"` (25 December 2026) puts a large headline at the top and the words at the foot, with room for the
    // shop's own drawing in the corner.
    const apart = settings.design === "band" && settings.bandWords === "apart";
    const drawing = settings.design === "band" && settings.showDrawing === true && Boolean(shopDrawingUrl(design));
    return (
      <section className={`fm-iwt-panel${settings.design === "band" ? " fm-iwt-band" : ""}${apart ? " fm-iwt-apart" : ""}${reverse ? " fm-iwt-panel-flip" : ""}${settings.phoneHidePhoto === true ? " fm-iwt-panel-nophone" : ""}`} style={bgStyle(settings)}>
        <div className="fm-iwt-panel-in" data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-iwt-panel-photo">
            {settings.imageUrl ? (
              <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 60vw, 100vw" alt={settings.imageAlt || ""} />
            ) : (
              <div className="fm-split-empty">{sc("sectionNoImage")}</div>
            )}
          </div>
          <div className="fm-iwt-panel-words" style={settings.design === "band" && (settings.panelColor || settings.panelTextColor) ? { background: settings.panelColor || undefined, color: settings.panelTextColor || undefined } : undefined}>
            {drawing && <ShopDrawing design={design} className="fm-iwt-drawing" />}
            {settings.eyebrow && <p className="fm-iwt-panel-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <AnimationContainer enabled={enableAnimations}>
              <h2 className="fm-iwt-panel-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</h2>
              <p className="fm-iwt-panel-body" style={bStyle(settings)} data-theme-field="body">{settings.body ?? fb("ImageWithTextSection.body")}</p>
              {settings.ctaText && (
                <a href={siteHref(settings.ctaUrl)} className={apart ? "fm-names-more" : "fm-iwt-panel-btn"} {...btnP(settings, apart ? linkS(settings) : undefined)}><span data-theme-field="ctaText">{settings.ctaText}</span></a>
              )}
            </AnimationContainer>
          </div>
        </div>
      </section>
    );
  }
  if (settings.design === "edge") {
    const facts = [1, 2, 3].map((n) => [`fact${n}Title`, `fact${n}Text`]).filter(([t, d]) => settings[t] || settings[d]);
    return (
      <section className={`fm-iwt-edge${reverse ? " fm-iwt-edge-flip" : ""}`} style={bgStyle(settings)}>
        <div className="fm-iwt-edge-photo">
          {settings.imageUrl ? (
            <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw" alt={settings.imageAlt || ""} />
          ) : (
            <div className="fm-split-empty">{sc("sectionNoImage")}</div>
          )}
        </div>
        <div className="fm-iwt-edge-panel" data-studio-spacing="" style={spacingStyle(settings)}>
          <AnimationContainer enabled={enableAnimations}>
            {settings.eyebrow && <p className="fm-iwt-edge-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h2 className="fm-iwt-edge-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ImageWithTextSection.title")}</h2>
            <p className="fm-iwt-edge-body" style={bStyle(settings)} data-theme-field="body">{settings.body ?? fb("ImageWithTextSection.body")}</p>
            {facts.length > 0 && (
              <dl className="fm-iwt-edge-facts">
                {facts.map(([t, d]) => (
                  <div key={t}>
                    {settings[t] && <dt style={hStyle(settings)} data-theme-field={t}>{settings[t]}</dt>}
                    {settings[d] && <dd data-theme-field={d}>{settings[d]}</dd>}
                  </div>
                ))}
              </dl>
            )}
            {settings.ctaText && (
              <a href={siteHref(settings.ctaUrl)} className="fm-iwt-edge-btn" {...btnP(settings, { ...(settings.accentColor ? { color: settings.accentColor } : {}), ...btnS(settings) })}>
                <span data-theme-field="ctaText">{settings.ctaText}</span>
              </a>
            )}
          </AnimationContainer>
        </div>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`grid md:grid-cols-2 gap-12 items-center ${reverse ? "md:[&>*:first-child]:order-2" : ""}`}>
            <div
              data-photo-frame="tall"
              className={`aspect-[4/3] overflow-hidden rounded-2xl bg-white/5 border border-white/10 ${hoverEffectClassName(settings.hoverEffect)}`}
              style={hoverEffectGlowStyle(settings.hoverEffect, settings.accentColor)}
            >
              {settings.imageUrl ? (
                <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" alt={settings.imageAlt || ""} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/20 text-xs uppercase tracking-widest">{sc("sectionNoImage")}</div>
              )}
            </div>
            <div className="space-y-5">
              {settings.eyebrow && (
                <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>
              )}
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-white" style={hStyle(settings)} data-theme-field="title">
                {settings.title ?? fb("ImageWithTextSection.title")}
              </h2>
              <p className="text-white/60 leading-relaxed whitespace-pre-line" style={bStyle(settings)} data-theme-field="body">
                {settings.body ?? fb("ImageWithTextSection.body")}
              </p>
              {settings.ctaText && (
                <a
                  href={siteHref(settings.ctaUrl)}
                  className="inline-block px-7 py-3 rounded-full text-[10px] font-bold tracking-[0.3em] uppercase"
                  {...btnP(settings, { backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) })}
                >
                  <span data-theme-field="ctaText">{settings.ctaText}</span>
                </a>
              )}
            </div>
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// SPLIT OPENING (editorial starter: big serif headline beside one edge-to-edge photo)
// ──────────────────────────────

export function SplitOpeningSection({ settings, enableAnimations }: any) {
  const sc = useSectionCopy();
  const accent = settings.accentColor || "var(--accent, #183dce)";
  const size = Number(settings.titleSizePx) || 0;
  const sizeMobile = Number(settings.titleSizePxMobile) || 0;
  const photoRight = settings.layout !== "image-left";
  // Photo on top (Gallery's Limestone Plinth, 2 December 2026): one wide photo, then the caption, headline and words in
  // three columns under it; the caption sits in the first column instead of on the photo.
  const top = settings.layout === "image-top";
  // Photo collage (Larder, 30 November 2026): with a second, third or fourth photo the photo side becomes a 2×2 grid.
  const collage = (["photo2", "photo3", "photo4"] as const).filter((k) => settings[`${k}Url`]).map((k) => [`${k}Url`, `${k}Alt`]);
  // Two pill buttons instead of the underlined link (Larder).
  const buttons = settings.linkStyle === "buttons";
  // Warehouse's Pure White Index (2 December 2026): the buttons can take the website's own button shape and colours, and
  // a round sticker in the accent colour can sit at the foot of the words (a big line and a small one).
  const siteButtons = buttons && settings.buttonShape === "site";
  const badge = (settings.badgeText || settings.badgeSubtext) ? (
    <p className="fm-split-badge" aria-hidden="true">
      {settings.badgeText && <b data-theme-field="badgeText">{settings.badgeText}</b>}
      {settings.badgeSubtext && <span data-theme-field="badgeSubtext">{settings.badgeSubtext}</span>}
    </p>
  ) : null;
  const vars: Record<string, string> = {
    "--fm-split-accent": accent,
    // The size is the size on a wide screen (1440px); narrower screens scale it down so a long word never runs into the photo.
    ...(size ? { "--fm-split-title": `min(${size}px, ${+(size / 14.4).toFixed(2)}vw)` } : {}),
    ...(sizeMobile ? { "--fm-split-title-phone": `${sizeMobile}px` } : {}),
    ...(settings.photoBgColor ? { "--fm-split-photo-bg": settings.photoBgColor } : {}),
  };
  const caption = (settings.captionNumber || settings.captionText) ? (
    <div className="fm-split-caption">
      {settings.captionNumber && <span data-theme-field="captionNumber">{settings.captionNumber}</span>}
      {settings.captionText && <span data-theme-field="captionText">{settings.captionText}</span>}
    </div>
  ) : null;
  return (
    <section className={`fm-split ${top ? "fm-split-top" : photoRight ? "" : "fm-split-flip"}${settings.phonePhotoFirst === true ? " fm-split-photo-first" : ""}${settings.panel === "button" ? " fm-split-panel" : ""}${siteButtons ? " fm-split-site-btns" : ""}`} style={{ ...bgStyle(settings), ...vars }}>
      <div className="fm-split-copy" data-studio-spacing="" style={spacingStyle(settings)}>
        {top && caption}
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && <p className="fm-split-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          <h1 className="fm-split-title" style={{ ...fitChars(`${settings.title ?? fb("SplitOpeningSection.title")} ${settings.accentWord || ""}`), ...hStyle(settings) }}>
            <span data-theme-field="title">{settings.title ?? fb("SplitOpeningSection.title")}</span>
            {settings.accentWord && <><br /><i className="fm-split-accent" data-theme-field="accentWord">{settings.accentWord}</i></>}
          </h1>
        </AnimationContainer>
        <div className={`fm-split-foot${buttons ? " fm-split-foot-buttons" : ""}`}>
          {settings.body && <p className="fm-split-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          {buttons ? (
            (settings.ctaText || settings.secondaryCtaText) && (
              <div className="fm-split-buttons">
                {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className={`fm-split-btn${top || siteButtons ? " store-btn-primary" : ""}`} {...btnP(settings)}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
                {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} className="fm-split-btn fm-split-btn-ghost" style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
              </div>
            )
          ) : settings.ctaText && (
            <a href={siteHref(settings.ctaUrl)} className="fm-split-link">
              <span data-theme-field="ctaText">{settings.ctaText}</span>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </a>
          )}
          {badge}
        </div>
      </div>
      <div className={`fm-split-photo${collage.length ? " fm-split-collage" : ""}`}>
        {collage.length ? (
          [["imageUrl", "imageAlt"], ...collage].map(([key, altKey], i) => settings[key] && (
            <div key={key} className="fm-split-tile">
              <StyledImage src={settings[key]} settings={settings} fieldKey={key} loading={i < 2 ? "eager" : "lazy"} decoding="async" fetchPriority={i === 0 ? "high" : undefined} sizes="(min-width: 768px) 27vw, 50vw" alt={settings[altKey] || ""} />
            </div>
          ))
        ) : settings.imageUrl ? (
          <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" sizes="(min-width: 768px) 54vw, 100vw" alt={settings.imageAlt || ""} />
        ) : (
          <div className="fm-split-empty">{sc("sectionNoImage")}</div>
        )}
        {!top && caption}
        {settings.plusUrl && (
          <a href={siteHref(settings.plusUrl)} className="fm-split-plus" aria-label={settings.plusLabel || settings.captionText || "View"}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </a>
        )}
      </div>
    </section>
  );
}

// ──────────────────────────────
// SLOW SEASON STARTER SECTIONS (24 November 2026, the owner's Figma "Slow Season" design). Colours come from the
// section's colour scheme or its colour fields, fonts from the theme; CSS `.fm-po*`, `.fm-bi*`, `.fm-duo*`, `.fm-orbit*`.
// ──────────────────────────────

const ArrowIcon = ({ down = false }: { down?: boolean }) => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" style={down ? { transform: "rotate(90deg)" } : undefined}><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.7" /></svg>
);
/** A line break wherever the owner typed one, so two-line headlines stay as designed. */
/** The section's own accent font (italic quote, story word), loaded on demand; empty = the heading font. */
function accentFontVars(s: any): { link: any; style: Record<string, string> } {
  const f = typeof s.accentFont === "string" ? s.accentFont.replace(/['"\\;{}<>]/g, "").trim() : "";
  if (!f) return { link: null, style: {} };
  return { link: <link rel="stylesheet" href={googleFontHref(f)} />, style: { "--accent-font": `'${f}', var(--heading-font, serif)` } };
}
const lines = (text: string) => String(text).split("\n").flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));
/** The longest word of a huge headline, so phone CSS can shrink the type until that word fits the screen (`--fit-chars`). */
const fitChars = (text: unknown) => ({ "--fit-chars": Math.max(1, ...String(text ?? "").split(/\s+/).map(w => w.length)) }) as Record<string, number>;

/** Where the words sit over a photo and how tall the part is, shared by the photo, slideshow and video openings. */
const placeClasses = (s: any) => (/^(top|center|bottom)-(left|center|right)$/.test(s.wordsAt || "") ? ` fm-po-at fm-po-at-${s.wordsAt.replace("-", " fm-po-at-x-")}` : "")
  + (s.height === "short" || s.height === "medium" || s.height === "full" ? ` fm-po-h-${s.height}` : "");
/** A slideshow or video drawn like the photo opening: light words on a shaded picture (`wordsLook: "photo"`, 24 December 2026). */
function LitOpening({ settings, media, shade, animate, words, names, edit, children, go, ...rest }: any) {
  return (
    <section className={`fm-po fm-po-solid fm-po-bottom${placeClasses(settings)}`} style={bgStyle(settings)} {...rest}>
      {media && <div className="fm-po-img">{media}</div>}
      <div className="fm-po-shade" style={{ opacity: Math.min(1, shade) }} />
      <div className="fm-po-copy" data-studio-spacing="" style={spacingStyle(settings)} {...edit}>
        <AnimationContainer enabled={animate}>
          {words[names.eyebrow] && <p className="fm-po-eyebrow" data-theme-field={names.eyebrow}>{words[names.eyebrow]}</p>}
          {words[names.title] && <h1 className="fm-po-title" style={{ ...fitChars(words[names.title]), ...hStyle(settings) }} data-theme-field={names.title}>{lines(words[names.title])}</h1>}
          {words[names.body] && <p className="fm-po-body" style={bStyle(settings)} data-theme-field={names.body}>{words[names.body]}</p>}
          {words.ctaText && <div className="fm-po-btns"><a href={siteHref(words[names.link]) ?? (go ? "#" : undefined)} onClick={go && !words[names.link] ? (e) => { e.preventDefault(); go(); } : undefined} className="fm-po-btn" {...btnP(settings)}><span data-theme-field="ctaText">{words.ctaText}</span></a></div>}
        </AnimationContainer>
      </div>
      {children}
    </section>
  );
}

/**
 * "Only your drawing" (24 December 2026): the shop's drawing, else its logo, else its name, alone on the part's colour, with
 * the words small underneath. CSS `.fm-po-drawing*`.
 */
function DrawingOpening({ settings, enableAnimations }: any) {
  const design = useSectionDesign();
  const own = String(settings.drawingUrl || "").trim(), drawn = own || shopDrawingUrl(design), logo = String(design?.logoUrl || "").trim();
  const words = typeof settings.title === "string" ? settings.title.trim() : "", name = useShopName();
  const place = placeClasses({ height: settings.height });
  return (
    <section className={`fm-po-drawing${settings.drawingSize ? ` fm-po-drawing-${settings.drawingSize}` : ""}${place}`} style={{ ...bgStyle(settings), ...(settings.textColor ? { color: settings.textColor } : {}) }}>
      <div className="fm-po-drawing-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {own ? <span className="fm-po-drawing-pic"><img src={own} alt="" loading="eager" decoding="async" fetchPriority="high" data-theme-field="drawingUrl" /></span>
            : drawn ? <ShopDrawing design={design} eager className="fm-po-drawing-pic" />
            : logo ? <span className="fm-po-drawing-pic"><img src={logo} alt="" loading="eager" decoding="async" fetchPriority="high" /></span>
            : <p className="fm-po-drawing-name" aria-hidden={words ? undefined : true}>{name}</p>}
          <h1 className={words ? "fm-po-drawing-title" : "sr-only"} style={words ? hStyle(settings) : undefined} data-theme-field="title">{words ? lines(settings.title) : name}</h1>
          {settings.body && <p className="fm-po-drawing-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          {(settings.ctaText || settings.secondaryCtaText) && <p className="fm-po-drawing-links">
            {settings.ctaText && <a href={siteHref(settings.ctaUrl)} {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
            {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
          </p>}
        </AnimationContainer>
      </div>
    </section>
  );
}

// Dark words of the owner's own need something light behind them: the page colour on "Plain side" (the block colour can be a
// deep one) and a light shade, not a black one, on a photo.
const darkWords = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) && [1, 3, 5].reduce((sum, at, i) => sum + parseInt(hex.slice(at, at + 2), 16) * [0.2126, 0.7152, 0.0722][i], 0) < 80;

export function PhotoOpeningSection({ settings, enableAnimations }: any) {
  const shade = settings.shadeOpacity ?? 0.65;
  // Solid buttons instead of the underlined link (the starter maker, 22 December 2026): a shop with a wide range needs a
  // clear first click, and room for a second one.
  const buttons = settings.linkStyle === "buttons" || settings.linkStyle === "shop";
  // "Coloured card" (23 December 2026): the words sit on a solid block in the photo's lower corner. CSS `.fm-po-card*`.
  const card = settings.layout === "card";
  // "Plain side" (23 December 2026): a photo with an empty right half, and the words straight on it with no shade. On
  // phones the words sit on the block colour with the photo underneath. CSS `.fm-po-clear*`.
  const clear = settings.layout === "clear";
  // A shade there fades the photo into the page's own colour behind the words, so a photo that isn't plain still reads.
  const wash = clear && settings.shadeOpacity > 0 && !!settings.imageUrl;
  // "Two photos" (23 December 2026): two tall photos side by side with nothing on them, and the headline at reading size
  // in a row underneath with its links. CSS `.fm-pair*`.
  // `pairWords: "on"` lays the headline and links over the photos, each link on its own photo (24 December 2026).
  if (settings.layout === "pair") {
    const photos = [["imageUrl", "imageAlt", settings.ctaUrl], ["secondImageUrl", "secondImageAlt", settings.secondaryCtaUrl || settings.ctaUrl]].filter(([key]) => settings[key]);
    const on = settings.pairWords === "on";
    return (
      <section className={`fm-pair${on ? " fm-pair-on" : ""}${settings.pairGap === "none" ? " fm-pair-touch" : ""}${placeClasses({ height: settings.height })}`} style={{ ...bgStyle(settings), ...(settings.textColor ? { color: settings.textColor } : {}) }}>
        <div className={`fm-pair-photos${photos.length === 1 ? " fm-pair-photos-one" : ""}`}>
          {!settings.imageUrl && <PhotoSlot field="imageUrl" />}
          {photos.map(([key, alt, url]) => {
            const photo = <StyledImage src={settings[key]} settings={settings} fieldKey={key} loading="eager" decoding="async" fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" alt={settings[alt] || ""} />;
            return url ? <a key={key} href={siteHref(url)} className="fm-pair-photo">{photo}</a> : <div key={key} className="fm-pair-photo">{photo}</div>;
          })}
          {settings.imageUrl && !settings.secondImageUrl && <PhotoSlot more field="secondImageUrl" words="Add a second photo" />}
        </div>
        {on && <div className="fm-pair-shade" style={{ opacity: shade }} aria-hidden="true" />}
        <div className="fm-pair-words" data-studio-spacing="" style={spacingStyle(settings)}>
          <div>
            {settings.eyebrow && <p className="fm-pair-small" data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h1 className="fm-pair-title" style={hStyle(settings)} data-theme-field="title">{lines(settings.title ?? fb("PhotoOpeningSection.title"))}</h1>
          </div>
          {settings.body && <p className="fm-pair-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          {(settings.ctaText || settings.secondaryCtaText) && (
            <div className="fm-pair-links">
              {settings.ctaText && <a href={siteHref(settings.ctaUrl)} {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
              {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
            </div>
          )}
        </div>
      </section>
    );
  }
  // "under" (25 December 2026): one wide photo inside the page's margins, the headline and a link in a row below it.
  if (settings.layout === "under") {
    const photo = <>
      {settings.imageUrl && <span className={`fm-under-photo${settings.phoneImageUrl ? " fm-under-wide" : ""}`}><StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" sizes="100vw" alt={settings.imageAlt || ""} /></span>}
      {settings.phoneImageUrl && <span className="fm-under-photo fm-under-phone"><StyledImage src={settings.phoneImageUrl} settings={settings} fieldKey="phoneImageUrl" loading="eager" decoding="async" sizes="100vw" alt={settings.imageAlt || ""} /></span>}
    </>;
    return (
      <section className={`fm-under${placeClasses({ height: settings.height })}`} style={{ ...bgStyle(settings), ...(settings.textColor ? { color: settings.textColor } : {}) }}>
        {!settings.imageUrl && <PhotoSlot field="imageUrl" />}
        {settings.ctaUrl ? <a href={siteHref(settings.ctaUrl)} className="fm-under-frame" tabIndex={-1} aria-hidden={settings.imageAlt ? undefined : true}>{photo}</a> : <div className="fm-under-frame">{photo}</div>}
        <div className="fm-under-words" data-studio-spacing="" style={spacingStyle(settings)}>
          <div>
            {settings.eyebrow && <p className="fm-pair-small" data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h1 className="fm-under-title" style={hStyle(settings)} data-theme-field="title">{lines(settings.title ?? fb("PhotoOpeningSection.title"))}</h1>
            {settings.body && <p className="fm-under-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          </div>
          {(settings.ctaText || settings.secondaryCtaText) && <div className="fm-pair-links">
            {settings.ctaText && <a href={siteHref(settings.ctaUrl)} {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
            {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
          </div>}
        </div>
      </section>
    );
  }
  if (settings.layout === "drawing") return <DrawingOpening settings={settings} enableAnimations={enableAnimations} />;
  // "Big words, no photo" (24 December 2026): the headline fills the screen on the part's own colours. The photo stays saved.
  const words = settings.layout === "words";
  // Where the words sit and how tall it is (24 December 2026): unset draws as before. CSS `.fm-po-at-*`, `.fm-po-h-*`.
  const place = placeClasses(clear ? { height: settings.height } : settings);
  // On a plain photo the words can sit at an exact spot (25 December 2026), and on phones at its foot over a shade.
  const spot = clear && settings.wordsWidth > 0;
  const low = clear && !!settings.phoneImageUrl && settings.phoneWordsAt === "foot";
  const spotVars = spot ? { "--po-left": `${settings.wordsLeft ?? 50}%`, "--po-top": `${settings.wordsTop ?? 34}%`, "--po-width": `${settings.wordsWidth}%` } as any : {};
  return (
    <section className={`fm-po${spot ? ` fm-po-spot${settings.wordsAlign === "center" ? " fm-po-spot-mid" : ""}` : ""}${low ? " fm-po-low" : ""}${buttons ? " fm-po-solid" : ""}${settings.linkStyle === "shop" ? " fm-po-shop" : ""}${settings.phoneImageUrl && !words ? " fm-po-has-phone" : ""}${settings.layout === "bottom" ? " fm-po-bottom" : card ? " fm-po-card" : clear ? " fm-po-clear" : words ? " fm-po-words" : ""}${place}`} style={{ ...bgStyle(settings), ...spotVars, ...(settings.textColor ? (low ? { "--po-ink": settings.textColor } as any : { color: settings.textColor }) : {}), ...(settings.textColor && darkWords(settings.textColor) ? { "--photo-shade-rgb": "255, 255, 255" } as any : {}), ...(wash && !settings.bgColor && (!settings.textColor || darkWords(settings.textColor)) ? { "--block": "var(--bg-color)", "--block-words": "rgb(var(--fg-rgb))" } as any : {}), ...(clear && settings.bgColor ? { "--block": settings.bgColor, "--block-words": settings.textColor || "var(--block-words)" } as any : {}) }}>
      {settings.phoneImageUrl && !words && <div className="fm-po-img fm-po-img-phone"><StyledImage src={settings.phoneImageUrl} settings={settings} fieldKey="phoneImageUrl" loading="eager" decoding="async" sizes="100vw" alt={settings.imageAlt || ""} /></div>}
      {settings.imageUrl && !words && <div className={`fm-po-img${clear && !settings.phoneImageUrl ? "" : " absolute inset-0"}`}><StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" sizes="100vw" alt={settings.imageAlt || ""} /></div>}
      {!card && !clear && !words && <div className="fm-po-shade" style={{ opacity: shade }} />}
      {wash && <div className="fm-po-shade fm-po-wash" style={{ opacity: settings.shadeOpacity }} />}
      <div className="fm-po-copy" data-studio-spacing="" style={{ ...spacingStyle(settings), ...(card && settings.cardColor ? { background: settings.cardColor } : {}) }}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && <p className="fm-po-eyebrow" data-theme-field="eyebrow">{settings.eyebrow}</p>}
          <h1 className="fm-po-title" style={{ ...fitChars(settings.title ?? fb("PhotoOpeningSection.title")), ...hStyle(settings) }} data-theme-field="title">{lines(settings.title ?? fb("PhotoOpeningSection.title"))}</h1>
          {settings.body && <p className="fm-po-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          {buttons ? (settings.ctaText || settings.secondaryCtaText) && (
            <div className="fm-po-btns">
              {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-po-btn" {...btnP(settings)}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
              {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} className="fm-po-btn fm-po-btn-ghost" style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
            </div>
          ) : settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-po-link" {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span><ArrowIcon /></a>}
        </AnimationContainer>
      </div>
      {(settings.captionLeft || settings.captionRight) && (
        <div className="fm-po-caption"><span data-theme-field="captionLeft">{settings.captionLeft}</span><span data-theme-field="captionRight">{settings.captionRight}</span></div>
      )}
      {settings.showScrollCue !== false && settings.layout !== "bottom" && !card && !clear && !words && <a className="fm-po-cue" href={siteHref(settings.scrollUrl) || "#main"} aria-label={settings.scrollLabel || "Scroll down"}><ArrowIcon down /></a>}
    </section>
  );
}

export function BigIntroSection({ settings, enableAnimations }: any) {
  return (
    <section className="fm-bi" style={bgStyle(settings)}>
      <div className="fm-bi-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <p className="fm-kicker" data-theme-field="eyebrow">{settings.eyebrow}</p>
        <AnimationContainer enabled={enableAnimations}>
          <div className="fm-bi-row">
            <h2 className="fm-bi-title" style={{ ...fitChars(settings.title ?? fb("BigIntroSection.title")), ...hStyle(settings) }} data-theme-field="title">{lines(settings.title ?? fb("BigIntroSection.title"))}</h2>
            {settings.body && <p className="fm-bi-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

/** A coloured panel of the feature pair: its words turn near-black or white, whichever reads better on the panel's colour. */
function duoPanelStyle(bg: unknown): CSSProperties | undefined {
  if (typeof bg !== "string" || !/^#[0-9a-f]{6}$/i.test(bg.trim())) return bg ? { backgroundColor: String(bg) } : undefined;
  // The words follow the panel colour Studio sets: near-black on a light panel, white on a dark one.
  const ink = "var(--duo-ink, #141414)", paper = "var(--duo-paper, #ffffff)";
  return { backgroundColor: bg, color: wantsLightText(bg.trim()) ? paper : ink };
}

export function FeatureDuoSection({ settings, enableAnimations }: any) {
  const af = accentFontVars(settings);
  return (
    <section className="fm-duo" style={{ ...bgStyle(settings), ...af.style }}>
      {af.link}
      <article className="fm-duo-a" style={duoPanelStyle(settings.leftBgColor)}>
        {settings.number && <div className="fm-duo-num" data-theme-field="number">{settings.number}</div>}
        <AnimationContainer enabled={enableAnimations}>
          <div className="fm-duo-photo">
            {settings.imageUrl ? <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 900px) 40vw, 80vw" alt={settings.imageAlt || ""} /> : null}
          </div>
        </AnimationContainer>
        <div className="fm-duo-detail">
          <p data-theme-field="detail">{settings.detail}</p>
          {settings.buttonText && <a href={siteHref(settings.buttonUrl)} className="fm-duo-btn custom-btn" {...btnP(settings)}><span data-theme-field="buttonText">{settings.buttonText}</span></a>}
        </div>
      </article>
      <article className="fm-duo-b" style={duoPanelStyle(settings.rightBgColor)}>
        <p className="fm-kicker" data-theme-field="kicker">{settings.kicker}</p>
        <blockquote className="fm-duo-quote" style={hStyle(settings)} data-theme-field="quote">{settings.quote ?? fb("FeatureDuoSection.quote")}</blockquote>
        {settings.sideImageUrl && <div className="fm-duo-small"><StyledImage src={settings.sideImageUrl} settings={settings} fieldKey="sideImageUrl" loading="lazy" decoding="async" sizes="30vw" alt="" /></div>}
      </article>
    </section>
  );
}

export function StoryOrbitSection({ settings, enableAnimations }: any) {
  const name = useShopName();
  const letter = (settings.letter || String(name || "").trim().charAt(0) || "A").slice(0, 2);
  const af = accentFontVars(settings);
  return (
    <section className="fm-orbit" style={{ ...bgStyle(settings), ...af.style }}>
      {af.link}
      <div className="fm-orbit-ring" aria-hidden="true"><span style={settings.accentColor ? { color: settings.accentColor } : undefined}>{letter}</span></div>
      <div className="fm-orbit-copy" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <p className="fm-kicker" data-theme-field="eyebrow">{settings.eyebrow}</p>
          <h2 className="fm-orbit-title" style={hStyle(settings)}>
            <span data-theme-field="title">{lines(settings.title ?? fb("StoryOrbitSection.title"))}</span>
            {settings.accentWord && <> <em data-theme-field="accentWord">{settings.accentWord}</em></>}
          </h2>
          {settings.body && <p className="fm-orbit-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-orbit-link" {...btnP(settings, linkS(settings))}><span data-theme-field="ctaText">{settings.ctaText}</span><ArrowIcon /></a>}
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// RICH TEXT
// ──────────────────────────────

export function RichTextSection({ settings, enableAnimations }: any) {
  const align = settings.align || "center";
  return (
    <section style={bgStyle(settings)}>
      <div className="py-20 px-6" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div
            className={`${mw(settings, "max-w-3xl")} mx-auto prose prose-invert ${align === "left" ? "text-left" : align === "right" ? "text-right" : "text-center"}`}
            style={bStyle(settings)}
            data-theme-field="html"
            dangerouslySetInnerHTML={{ __html: sampleHtml(settings.html, "<p>Use this rich text section to share information with your customers.</p>") }}
          />
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// SCROLLING TEXT (marquee)
// ──────────────────────────────

/**
 * The shop's free-shipping amount, formatted, for a banner line that asks for it (`{freeShippingOver}`, promises.ts);
 * null while the shipping rules load or when the shop has no rule that makes every option free. Reads nothing unless asked.
 */
function useFreeShippingOver(needed: boolean): string | null {
  const { formatPrice } = useCurrency();
  const [threshold, setThreshold] = useState<number | null>(null);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    loadShippingProfiles().then((profiles) => { if (live) setThreshold(profiles ? shopFreeShipThreshold(profiles) : null); });
    return () => { live = false; };
  }, [needed]);
  // A round amount reads as one in a banner ("CA$ 75", not "CA$ 75.00").
  return threshold != null ? formatPrice(threshold).replace(/[.,]00$/, "") : null;
}

export function MarqueeSection({ settings }: any) {
  const separator = settings.separator || "·";
  const written = String(settings.text ?? fb("MarqueeSection.text"));
  // No made-up promises: the shop's own free-shipping amount, and the line left out when it has none.
  const freeOver = useFreeShippingOver(written.includes(FREE_SHIPPING_TOKEN));
  const text = fillBannerText(written, separator, freeOver);
  if (!text.trim()) return null;
  const speed = Math.max(5, Math.min(120, settings.speed ?? 20));
  const fontSize = Math.max(10, Math.min(120, settings.fontSize ?? 28));
  const bold = settings.bold ?? true;
  const uppercase = settings.uppercase ?? true;
  const background = settings.background || "transparent";
  const color = settings.color || undefined;

  const phrase = Array.from({ length: 4 }).map(() => text).join(`  ${separator}  `);
  const wordStyle = {
    fontSize,
    color,
    ...(settings.fontWeight != null ? { fontWeight: settings.fontWeight } : {}),
    ...(settings.letterSpacing != null ? { letterSpacing: `${settings.letterSpacing}em` } : {}),
  };

  // "Hold still": the lines split at the separator and spread evenly across one quiet row, each led by the separator
  // in the accent colour (the Aurel ticker). Wraps on a phone instead of moving.
  if (settings.still) {
    const lines = String(text).split(separator).map((line) => line.trim()).filter(Boolean);
    return (
      <section className="fm-ticker-still" style={{ background, ...bgStyle(settings) }}>
        <ul className={`${bold ? "font-black" : "font-medium"} ${uppercase ? "uppercase" : ""}`} style={wordStyle}>
          {lines.map((line, i) => (
            <li key={i}><span aria-hidden="true" className="fm-ticker-mark">{separator}</span>{line}</li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="overflow-hidden py-8" style={{ background, ...bgStyle(settings) }}>
      <div className="flex w-max animate-marquee" style={{ ["--marquee-duration" as any]: `${speed}s` }}>
        {[0, 1].map((copy) => (
          <span
            key={copy}
            aria-hidden={copy === 1}
            className={`px-6 ${bold ? "font-black" : "font-medium"} ${uppercase ? "uppercase" : ""} tracking-tight`}
            style={{
              ...(settings.headingLetters ? { fontFamily: "var(--heading-font)" } : {}),
              fontSize,
              color,
              ...(settings.fontWeight != null ? { fontWeight: settings.fontWeight } : {}),
              ...(settings.letterSpacing != null ? { letterSpacing: `${settings.letterSpacing}em` } : {}),
            }}
          >
            {phrase}
            {`  ${separator}  `}
          </span>
        ))}
      </div>
    </section>
  );
}

// ──────────────────────────────
// MULTICOLUMN (with column blocks)
// ──────────────────────────────

export function MulticolumnSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = Math.max(2, Math.min(6, settings.columns ?? 3));
  const textAlign = aClass(settings);
  // Ruled promises (Warehouse's Pure White Index, 2 December 2026): edge-to-edge columns between thin rules, a big
  // number in the accent colour (01, 02…), the title and a line. CSS `.fm-mc-ruled*`.
  // Lead card first (Salon's Sage Ritual, 2 December 2026): the first card filled with the second colour, its links as
  // round chips and its link as a button; the rest are plain cards. Title and subtitle above. CSS `.fm-mc-lead*`.
  // Split cards (Commission's Walnut Portfolio, 2 December 2026): each card a photo on the left and its words on the
  // right (photo on top on phones); the first card's words sit on the accent colour, the rest on the surface colour.
  // An item's small label sits above its title. CSS `.fm-mc-split*`.
  if (settings.cardStyle === "split") {
    return (
      <section className="fm-mc-split-wrap" style={bgStyle(settings)}>
        <div className={`fm-mc-split-inner mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          {settings.title && <h2 className={`fm-mc-lead-title fm-mc-split-head ${textAlign}`} style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          <ul className="fm-mc-split" style={{ "--fm-mc-cols": Math.min(cols, 3) } as any}>
            {items.map((item: any, idx: number) => (
              <li key={idx} {...blockEditAttrs(item, idx)} className="fm-mc-split-card">
                <div className="fm-mc-split-photo" data-photo-frame="">
                  {item.imageUrl && <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="(min-width: 768px) 25vw, 100vw" loading="lazy" decoding="async" className="w-full h-full object-cover" alt={item.imageAlt || ""} />}
                </div>
                <div className="fm-mc-split-words">
                  {item.eyebrow && <p className="fm-mc-split-label">{item.eyebrow}</p>}
                  <h3 className="fm-mc-split-title" style={hStyle(settings)}>{item.title || fb("MulticolumnSection.item.title")}</h3>
                  {item.body && <p className="fm-mc-split-body" style={bStyle(settings)}>{item.body}</p>}
                  {item.linkText && <a href={siteHref(item.linkUrl)} className="fm-mc-split-btn" style={btnShape(settings)}>{item.linkText}</a>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  if (settings.cardStyle === "lead") {
    return (
      <section className="fm-mc-lead-wrap" style={bgStyle(settings)}>
        <div className={`fm-mc-lead-inner mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          {(settings.title || settings.subtitle) && (
            <div className={`fm-mc-lead-head ${textAlign}`}>
              {settings.title && <h2 className="fm-mc-lead-title" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
              {settings.subtitle && <p className="fm-mc-lead-sub" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            </div>
          )}
          <ul className="fm-mc-lead" style={{ "--fm-mc-cols": cols } as any}>
            {items.map((item: any, idx: number) => (
              <li key={idx} {...blockEditAttrs(item, idx)} className="fm-mc-lead-card">
                <h3 className="fm-mc-lead-card-title" style={hStyle(settings)}>{item.title || fb("MulticolumnSection.item.title")}</h3>
                {item.body && <p className="fm-mc-lead-card-body" style={bStyle(settings)}>{item.body}</p>}
                {Array.isArray(item.links) && item.links.some((l: any) => l?.text) && (
                  <div className="fm-mc-lead-chips">
                    {item.links.filter((l: any) => l?.text).map((l: any, i: number) => (
                      <a key={i} href={siteHref(l.url)} className="fm-mc-lead-chip">{l.text}</a>
                    ))}
                  </div>
                )}
                {item.linkText && <a href={siteHref(item.linkUrl)} className={idx === 0 ? "fm-mc-lead-btn store-btn-primary" : "fm-mc-link"} {...(idx === 0 ? btnP(settings) : {})}>{item.linkText}</a>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  // Short notes (24 December 2026): words only, side by side, one under another on phones. CSS `.fm-notes*`.
  if (settings.cardStyle === "notes") {
    return (
      <section style={bgStyle(settings)}>
        <div data-photo={settings.imageUrl ? "" : undefined} className={`fm-notes${MW_MAP[settings.containerWidth] ? ` mx-auto ${MW_MAP[settings.containerWidth]}` : ""}`} data-studio-spacing="" style={spacingStyle(settings)}>
          {settings.imageUrl && <div className="fm-notes-photo"><StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 22vw, 40vw" alt={settings.imageAlt || ""} /></div>}
          {settings.title && <h2 className={`fm-notes-head ${textAlign}`} style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          <ul className="fm-notes-list" style={{ "--fm-mc-cols": cols } as any}>
            {items.map((item: any, idx: number) => (
              <li key={idx} {...blockEditAttrs(item, idx)}>
                <h3 className="fm-notes-title" style={settings.imageUrl && settings.headingColor ? { color: settings.headingColor } : undefined}>{item.title || fb("MulticolumnSection.item.title")}</h3>
                {item.body && <p className="fm-notes-body" style={bStyle(settings)}>{item.body}</p>}
                {item.linkText && <a href={siteHref(item.linkUrl)} className="fm-names-more">{item.linkText}</a>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  // "Half and half" (29 December 2026): a picture on one half, the words as ruled rows on the other (Halves.tsx).
  if (settings.cardStyle === "halves") {
    return (
      <Halves side={halfSide(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
        picture={settings.imageUrl ? <div className="fm-hv-side"><StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw" alt={settings.imageAlt || ""} /></div> : null}>
        {(settings.title || settings.subtitle) && <div>
          {settings.title && <h2 className="fm-hv-title" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          {settings.subtitle && <p className="fm-hv-note" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
        </div>}
        <ul className="fm-hv-rows" data-labels="">
          {items.map((item: any, idx: number) => (
            <li key={idx} {...blockEditAttrs(item, idx)} className="fm-hv-row">
              <h3 className="fm-hv-label" style={settings.headingColor ? { color: settings.headingColor } : undefined}>{item.title || fb("MulticolumnSection.item.title")}</h3>
              <div className="fm-hv-text" style={bStyle(settings)}>{item.body && <p>{item.body}</p>}{item.linkText && <a href={siteHref(item.linkUrl)} className="fm-names-more">{item.linkText}</a>}</div>
            </li>
          ))}
        </ul>
        {settings.__button?.text && <a className="fm-names-more" href={settings.__button.url}>{settings.__button.text}</a>}
      </Halves>
    );
  }
  // Photos on top, no boxes (Commission, 23 December 2026). CSS `.fm-mc-plain*`.
  if (settings.cardStyle === "plain") {
    return (
      <section style={bgStyle(settings)}>
        <div className={`fm-mc-plain${settings.phoneSwipe === true ? " fm-mc-swipe" : ""}${settings.quietBody === true ? " fm-mc-quiet" : ""}${settings.phoneColumns === "1" ? " fm-mc-phone1" : ""}${MW_MAP[settings.containerWidth] ? ` mx-auto ${MW_MAP[settings.containerWidth]}` : ""}`} data-studio-spacing="" style={spacingStyle(settings)}>
          {settings.title && <h2 className={`fm-mc-plain-head ${textAlign}`} style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          <ul className="fm-mc-plain-list" style={{ "--fm-mc-cols": cols } as any}>
            {items.map((item: any, idx: number) => (
              <li key={idx} {...blockEditAttrs(item, idx)}>
                {item.imageUrl && (
                  <div className="fm-mc-plain-photo" data-photo-frame="" style={settings.photoShape ? { aspectRatio: aspectRatioValue(settings.photoShape, "4 / 3") } : undefined}>
                    <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="(min-width: 768px) 25vw, 50vw" loading="lazy" decoding="async" className="w-full h-full object-cover" style={{ objectPosition: imageObjectPositionFromFocal(item.imageUrl__focalX, item.imageUrl__focalY) }} alt={item.imageAlt || ""} />
                  </div>
                )}
                {!(settings.quietBody === true && item.title === "" && item.body) && <h3 className="fm-mc-plain-title" style={{ ...hStyle(settings), fontSize: undefined }}>{item.title || fb("MulticolumnSection.item.title")}</h3>}
                {item.body && <p className="fm-mc-plain-body" style={bStyle(settings)}>{item.body}</p>}
                {item.linkText && <a href={siteHref(item.linkUrl)} className="fm-mc-link">{item.linkText}</a>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  if (settings.cardStyle === "ruled") {
    return (
      <section className="fm-mc-ruled-wrap" style={bgStyle(settings)}>
        {settings.title && <h2 className={`fm-mc-ruled-head ${textAlign}`} style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
        <ol className="fm-mc-ruled" data-studio-spacing="" style={{ "--fm-mc-cols": cols, ...spacingStyle(settings) } as any}>
          {items.map((item: any, idx: number) => (
            <li key={idx} {...blockEditAttrs(item, idx)} className="fm-mc-ruled-item">
              {settings.numbered && <span className="fm-mc-ruled-number" aria-hidden="true">{String(idx + 1).padStart(2, "0")}</span>}
              <h3 className="fm-mc-ruled-title" style={hStyle(settings)}>{item.title || fb("MulticolumnSection.item.title")}</h3>
              {item.body && <p className="fm-mc-ruled-body" style={bStyle(settings)}>{item.body}</p>}
              {item.linkText && <a href={siteHref(item.linkUrl)} className="fm-mc-link">{item.linkText}</a>}
            </li>
          ))}
        </ol>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className={`mb-12 ${textAlign}`}>
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">
                  {settings.title}
                </h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
        </AnimationContainer>
        {settings.cardStyle === "cards" ? (
          // Step cards (Larder, 30 November 2026): a photo across the top, an optional number, the title and a line; the
          // last card takes the second colour. Colours from the theme tokens, CSS `.fm-mc-*`.
          <ol className="fm-mc-cards" style={{ "--fm-mc-cols": cols } as any}>
            {items.map((item: any, idx: number) => (
              <li key={idx} {...blockEditAttrs(item, idx)} className="fm-mc-card">
                {item.imageUrl && (
                  <div className="fm-mc-photo">
                    <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="(min-width: 768px) 33vw, 100vw" loading="lazy" decoding="async" className="w-full h-full object-cover" alt={item.imageAlt || ""} />
                  </div>
                )}
                <div className="fm-mc-text">
                  {settings.numbered && <span className="fm-mc-number" aria-hidden="true">{idx + 1}</span>}
                  <h3 className="fm-mc-title" style={hStyle(settings)}>{item.title || fb("MulticolumnSection.item.title")}</h3>
                  {item.body && <p className="fm-mc-body" style={bStyle(settings)}>{item.body}</p>}
                  {item.linkText && <a href={siteHref(item.linkUrl)} className="fm-mc-link">{item.linkText}</a>}
                </div>
              </li>
            ))}
          </ol>
        ) : (
        <div className="grid gap-8" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item: any, idx: number) => (
            <AnimationContainer key={idx} enabled={enableAnimations} delay={idx * 0.1}>
              <div {...blockEditAttrs(item, idx)} className={`space-y-4 ${textAlign}`}>
                {item.imageUrl && (
                  <div className="aspect-square w-32 max-w-full mx-auto rounded-full overflow-hidden border border-white/10">
                    <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="128px" loading="lazy" decoding="async" className="w-full h-full object-cover" alt={item.title || ""} />
                  </div>
                )}
                <h3 className="text-lg font-bold text-white" style={bStyle(settings)}>{item.title || fb("MulticolumnSection.item.title")}</h3>
                <p className="text-white/60 text-sm" style={bStyle(settings)}>{item.body || ""}</p>
                {Array.isArray(item.links) && item.links.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    {item.links.map((link: any, linkIdx: number) => (
                      <a
                        key={linkIdx}
                        href={siteHref(link.url)}
                        className="text-xs font-bold tracking-widest uppercase text-white/80 underline"
                      >
                        {link.text}
                      </a>
                    ))}
                  </div>
                ) : (
                  item.linkText && (
                    <a href={siteHref(item.linkUrl)} className="text-xs font-bold tracking-widest uppercase text-white/80 underline">
                      {item.linkText}
                    </a>
                  )
                )}
              </div>
            </AnimationContainer>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}

// ──────────────────────────────
// SLIDESHOW (with slide blocks)
// ──────────────────────────────

export function SlideshowSection({ settings, enableAnimations }: any) {
  const slides = visibleBlocks(settings.slides || settings.items || settings.blocks || []);
  const [active, setActive] = useState(0);
  const [inspecting, setInspecting] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preview") !== "true") return;
    const select = (event: Event) => {
      const id = (event as CustomEvent).detail?.blockId;
      const index = slides.findIndex((slide: any) => slide.id === id);
      if (index >= 0) { setActive(index); setInspecting(true); }
    };
    const mode = (event: Event) => setInspecting((event as CustomEvent).detail === "edit");
    window.addEventListener("studio:selection", select); window.addEventListener("studio:mode", mode);
    return () => { window.removeEventListener("studio:selection", select); window.removeEventListener("studio:mode", mode); };
  }, [slides]);

  // Autoplay waits a full interval after every change (arrows and dots too), stops while the shopper points at
  // or tabs into the slideshow, and never runs for shoppers who asked their device for reduced motion.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (inspecting || hovered || focused || !settings.autoplay || slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % slides.length), Math.max(2000, settings.autoplaySpeed || 5000));
    return () => clearTimeout(t);
  }, [active, slides.length, settings.autoplay, settings.autoplaySpeed, inspecting, hovered, focused]);

  if (slides.length === 0) {
    // Owner guidance: the Studio preview shows how to fill it; shoppers see nothing.
    if (!inStudioPreview()) return null;
    return (
      <section className="h-[60vh] flex items-center justify-center bg-white/[0.02] text-white/30 text-xs uppercase tracking-widest">
        Add slides to this slideshow
      </section>
    );
  }

  const slide = slides[active] || slides[0];
  if (settings.wordsLook === "photo") return (
    <LitOpening settings={settings} words={slide} names={{ eyebrow: "eyebrow", title: "title", body: "subtitle", link: "ctaUrl" }} edit={blockEditAttrs(slide, active)}
      shade={(slide.overlayOpacity ?? 0.4) + 0.25} animate={enableAnimations} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)}
      onBlur={(e: React.FocusEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
      media={slide.imageUrl && <StyledImage src={slide.imageUrl} settings={slide} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" sizes="100vw" alt={slide.imageAlt || ""} />}>
      {slides.length > 1 && <div className="fm-po-nav">
        <button type="button" onClick={() => setActive((a) => (a - 1 + slides.length) % slides.length)} aria-label={settings.prevAria ?? fb("SlideshowSection.prevAria")}><ChevronLeft size={20} aria-hidden="true" /></button>
        <span aria-live="polite">{active + 1} / {slides.length}</span>
        <button type="button" onClick={() => setActive((a) => (a + 1) % slides.length)} aria-label={settings.nextAria ?? fb("SlideshowSection.nextAria")}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>}
    </LitOpening>
  );

  return (
    <section
      className="relative w-full h-[70vh] min-h-[480px] overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    >
      {slide.imageUrl && (
        <div className="absolute inset-0">
          <StyledImage src={slide.imageUrl} settings={slide} fieldKey="imageUrl" loading="lazy" decoding="async" alt={slide.title || ""} />
        </div>
      )}
      <div className="absolute inset-0" style={{ backgroundColor: "rgb(var(--overlay-rgb))", opacity: slide.overlayOpacity ?? 0.4 }} />
      <AnimationContainer enabled={enableAnimations}>
        <div
          {...blockEditAttrs(slide, active)}
          className={`relative z-10 h-full flex flex-col items-center justify-center text-center px-6 ${mw(settings, "max-w-3xl")} mx-auto`}
        >
          {slide.eyebrow && (
            <p className="text-[10px] tracking-[0.3em] font-bold uppercase text-white/70 mb-4" data-theme-field="eyebrow">{slide.eyebrow}</p>
          )}
          <h2 className="text-4xl md:text-6xl font-black uppercase text-white mb-4" data-theme-field="title">{slide.title}</h2>
          {slide.subtitle && <p className="text-white/70 text-lg mb-8" data-theme-field="subtitle">{slide.subtitle}</p>}
          {slide.ctaText && (
            <a
              href={siteHref(slide.ctaUrl)}
              className="px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase text-black"
              style={{ backgroundColor: slide.accentColor || "rgb(var(--fg-rgb, 255, 255, 255))" }}
              data-theme-field="ctaText"
            >
              {slide.ctaText}
            </a>
          )}
        </div>
      </AnimationContainer>
      {slides.length > 1 && (
        <>
          <button
            onClick={() => setActive((a) => (a - 1 + slides.length) % slides.length)}
            aria-label={settings.prevAria ?? fb("SlideshowSection.prevAria")}
            className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center backdrop-blur hover:bg-white/20"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setActive((a) => (a + 1) % slides.length)}
            aria-label={settings.nextAria ?? fb("SlideshowSection.nextAria")}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center backdrop-blur hover:bg-white/20"
          >
            <ChevronRight size={18} />
          </button>
          <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-2">
            {slides.map((_: any, i: number) => (
              <button key={i} type="button" onClick={() => setActive(i)} aria-current={i === active ? "true" : undefined} aria-label={(settings.dotAria ?? fb("SlideshowSection.dotAria")).replace("{n}", String(i + 1))} className={`w-2 h-2 rounded-full transition-all ${i === active ? "bg-white w-6" : "bg-white/40"}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// ──────────────────────────────
// VIDEO
// ──────────────────────────────

// YouTube watch / youtu.be / shorts / embed / live links and Vimeo (incl. player.vimeo.com/video/…) links.
// A link on one of these hosts is never handed to <video>, which can't play a web page.
const youtubeIdOf = (url: string) => url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{6,})/i)?.[1];
const vimeoIdOf = (url: string) => url.match(/vimeo\.com\/(?:video\/)?(\d+)/i)?.[1];
const isVideoPageHost = (url: string) => /youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com/i.test(url);

export function VideoSection({ settings, enableAnimations }: any) {
  const url = settings.videoUrl || "";
  let embed = "";
  const ytId = youtubeIdOf(url);
  const vmId = ytId ? undefined : vimeoIdOf(url);
  if (ytId) embed = `https://www.youtube.com/embed/${ytId}?rel=0`;
  else if (vmId) embed = `https://player.vimeo.com/video/${vmId}`;

  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || settings.title || settings.subtitle) && (
            <div className="text-center mb-8">
              {settings.eyebrow && (
                <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50 mb-3" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>
              )}
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
          <div className="aspect-video w-full overflow-hidden rounded-2xl fm-surface border border-white/10">
            {embed ? (
              <iframe src={embed} title={settings.title ?? fb("VideoSection.title")} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="w-full h-full" />
            ) : url && !isVideoPageHost(url) ? (
              <video src={url} controls poster={settings.posterUrl} className="w-full h-full object-cover" />
            ) : inStudioPreview() ? (
              // Owner guidance: shown in the Studio preview only, never to shoppers.
              <div className="w-full h-full flex items-center justify-center text-white/30 text-xs uppercase tracking-widest">
                Paste a YouTube, Vimeo or MP4 URL
              </div>
            ) : null}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// LOGO LIST
// ──────────────────────────────

export function LogoListSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className="text-center mb-8">
              {settings.title && (
                <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/40" style={hStyle(settings)} data-theme-field="title">{settings.title}</p>
              )}
              {settings.subtitle && (
                <p className="mt-2 text-white/40 text-xs" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16">
            {items.map((item: any, idx: number) => (
              <div key={idx} {...blockEditAttrs(item, idx)} className="opacity-60 hover:opacity-100 transition-opacity">
                {item.logoUrl ? (
                  <ResponsiveImage src={item.logoUrl} media={item[mediaKey("logoUrl")]} phone={phonePhoto(item, "logoUrl")} sizes="160px" alt={item.alt || ""} loading="lazy" decoding="async" className="h-10 w-auto object-contain" />
                ) : (
                  <span className="text-white/40 text-sm font-bold uppercase tracking-widest">{item.alt || fb("LogoListSection.item.alt")}</span>
                )}
              </div>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// COLLAPSIBLE / ACCORDION
// ──────────────────────────────

export function CollapsibleSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-3xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className="text-center mb-8">
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
          <div className="border-t border-white/10">
            {items.map((item: any, idx: number) => (
              <details key={idx} {...blockEditAttrs(item, idx)} className="border-b border-white/10 group">
                <summary className="flex items-center justify-between cursor-pointer py-5 text-white text-sm font-bold tracking-wide uppercase" style={bStyle(settings)}>
                  {item.heading || fb("CollapsibleSection.item.heading")}
                  <span aria-hidden="true" className="text-white/40 group-open:rotate-45 transition-transform">+</span>
                </summary>
                <div
                  className="text-white/60 text-sm pb-6 prose prose-invert max-w-none"
                  style={bStyle(settings)}
                  data-theme-field="content"
                  dangerouslySetInnerHTML={{ __html: item.content || "" }}
                />
              </details>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// COLLECTION LIST
// ──────────────────────────────

/** How many products sit in a category tile's category: its words match the product's category, or its link ends in
 *  the category's address (/collections/sweaters). */
function categoryCount(books: any[] | undefined, item: any): number {
  if (!Array.isArray(books)) return 0;
  const name = String(item?.title || "").trim().toLowerCase();
  const slug = String(item?.linkUrl || "").split(/[?#]/)[0].split("/").filter(Boolean).pop()?.toLowerCase() || "";
  const sluggy = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return books.filter((b) => (b?.categories || []).some((c: any) => {
    const v = String(c || "").trim();
    return (name && v.toLowerCase() === name) || (slug && sluggy(v) === slug);
  })).length;
}

/** "names" (23 December 2026): the categories as very large words, and one photo that follows the word pointed at or
 *  reached with the keyboard. On phones each word has its own small photo. CSS `.fm-cl-names*`. */
function CategoryNames({ settings, items }: any) {
  const [on, setOn] = useState(0);
  const Title = settings.__mainHeading ? "h1" : "h2";
  const first = settings.__mainHeading ? "eager" : "lazy";
  return (
    <section className={`fm-cl-names${settings.__mainHeading ? " fm-cl-names-top" : ""}`} data-studio-spacing="" style={{ ...bgStyle(settings), ...(settings.textColor ? { color: settings.textColor } : {}), ...spacingStyle(settings) }}>
      <div>
        {settings.title && <Title className="fm-plain-head" style={hStyle(settings)} data-theme-field="title">{settings.title}</Title>}
        {settings.subtitle && <p className="fm-cl-names-sub" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
        <ul className="fm-cl-names-list">
          {items.map((item: any, idx: number) => (
            <li key={idx}>
              <a href={siteHref(item.linkUrl)} {...blockEditAttrs(item, idx)} className="fm-cl-names-link" data-on={idx === on || undefined} onMouseEnter={() => setOn(idx)} onFocus={() => setOn(idx)}>
                {item.imageUrl && <span className="fm-cl-names-thumb"><ResponsiveImage src={item.imageUrl} sizes="72px" alt="" loading={first} decoding="async" /></span>}
                <span className="fm-cl-names-name">{item.title || fb("CollectionListSection.item.title")}</span>
                {item.subtitle && <span className="fm-cl-names-note">{item.subtitle}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="fm-cl-names-photo" aria-hidden="true">
        {items.map((item: any, idx: number) => item.imageUrl ? <ResponsiveImage key={idx} src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="50vw" alt="" loading={idx === 0 ? first : "lazy"} decoding="async" className={idx === on ? "fm-cl-names-on" : ""} /> : null)}
      </div>
    </section>
  );
}

export function CollectionListSection({ settings, books, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = Math.max(2, Math.min(5, settings.columns ?? 3));
  const textAlign = aClass(settings);
  // "wide" (23 December 2026): photos nearly edge to edge in the shape the owner picks, one to five across, with the name
  // and a line in plain words under each. CSS `.fm-cl-wide*`.
  if (settings.design === "wide") {
    const across = Math.max(1, Math.min(5, settings.columns ?? 2));
    const Title = settings.__mainHeading ? "h1" : "h2";
    // The names can lie on the photos, and the photos can touch (24 December 2026).
    return (
      <section className={`fm-cl-wide${settings.__mainHeading ? " fm-cl-wide-top" : ""}${settings.nameOn === "photo" ? " fm-cl-on" : ""}${settings.tileGap === "none" ? " fm-cl-touch" : ""}`} data-studio-spacing="" style={{ ...bgStyle(settings), ...spacingStyle(settings) }}>
        {settings.title && <Title className={`fm-plain-head ${textAlign}`} style={hStyle(settings)} data-theme-field="title">{settings.title}</Title>}
        {settings.subtitle && <p className={`fm-cl-wide-sub ${textAlign}`} style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
        <ul className={`fm-cl-wide-grid${across > 2 ? " fm-cl-wide-many" : ""}`} style={{ "--fm-cl-cols": across, "--fm-cl-shape": aspectRatioValue(settings.photoShape, across === 1 ? "16 / 9" : "4 / 5") } as any}>
          {items.map((item: any, idx: number) => (
            <li key={idx}>
              <a href={siteHref(item.linkUrl)} {...blockEditAttrs(item, idx)} className="fm-cl-wide-link">
                <span className="fm-cl-wide-photo">
                  {item.imageUrl && <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes={`(min-width: 768px) ${Math.round(100 / across)}vw, 100vw`} alt="" loading={settings.__mainHeading ? "eager" : "lazy"} decoding="async" className="w-full h-full object-cover" />}
                </span>
                <span className="fm-cl-wide-name" style={hStyle(settings)}>{item.title || fb("CollectionListSection.item.title")}</span>
                {item.subtitle && <span className="fm-cl-wide-note">{item.subtitle}</span>}
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (settings.design === "names") return <CategoryNames settings={settings} items={items} />;
  // Photos over a ruled caption bar (Warehouse's Pure White Index, 2 December 2026): the tiles run edge to edge, each
  // photo sits over a bar with the name and a count (Count words, "{count} styles"), and on phones the tiles become a
  // row of outlined buttons, the first one filled. Colours and fonts are theme tokens, CSS `.fm-cl-bar*`.
  // "cards" is the soft version: rounded photos inside the page width with the name under each, two across on phones.
  if (settings.design === "bar" || settings.design === "cards") {
    const k = settings.design === "cards" ? "fm-cl-cards" : "fm-cl-bar";
    const countWords = typeof settings.countLabel === "string" ? settings.countLabel : "";
    return (
      <section className={k} style={bgStyle(settings)}>
        {(settings.title || settings.subtitle) && (
          <div className={`${k}-head ${textAlign}`} data-studio-spacing="" style={spacingStyle(settings)}>
            {settings.title && <h2 style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
            {settings.subtitle && <p style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
          </div>
        )}
        <ul className={`${k}-grid`} style={{ "--fm-cl-cols": cols, ...(settings.photoShape && k === "fm-cl-cards" && { "--fm-cl-shape": aspectRatioValue(settings.photoShape, "1") }) } as any}>
          {items.map((item: any, idx: number) => {
            const count = countWords ? categoryCount(books, item) : 0;
            // "{count} style|{count} styles": the words before the bar are for one product.
            const [one, many = one] = countWords.split("|");
            const note = item.subtitle || (count ? (count === 1 ? one : many).replace("{count}", String(count)).trim() : "");
            return (
              <li key={idx} className={`${k}-item`}>
                <a href={siteHref(item.linkUrl)} {...blockEditAttrs(item, idx)} className={`${k}-link`}>
                  <span className={`${k}-photo`}>
                    {item.imageUrl && <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes={`(min-width: 768px) ${Math.round(100 / cols)}vw, 50vw`} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />}
                  </span>
                  <span className={`${k}-cap`}>
                    <span className={`${k}-name`} style={hStyle(settings)}>{item.title || fb("CollectionListSection.item.title")}</span>
                    {note && <span className={`${k}-note`}>{note} <span aria-hidden="true">→</span></span>}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className={`mb-10 ${textAlign}`}>
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
        </AnimationContainer>
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item: any, idx: number) => (
            <AnimationContainer key={idx} enabled={enableAnimations} delay={idx * 0.05}>
              <a href={siteHref(item.linkUrl)} {...blockEditAttrs(item, idx)} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-white/5">
                {item.imageUrl && (
                  <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="(min-width: 768px) 33vw, 50vw" alt={item.title || ""} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  <h3 className="text-white text-lg font-bold uppercase tracking-tight">{item.title || fb("CollectionListSection.item.title")}</h3>
                  {item.subtitle && <p className="text-white/70 text-xs">{item.subtitle}</p>}
                </div>
              </a>
            </AnimationContainer>
          ))}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// FEATURED PRODUCT
// ──────────────────────────────

export function FeaturedProductSection({ settings, books, onProductClick, enableAnimations }: any) {
  const { formatBookPrice } = useCurrency();
  const target: any = pickBook(books, settings);

  if (!target) return null;

  const photo = target.photos?.[0]?.url;

  return (
    <section style={bgStyle(settings)}>
      <div className={`py-24 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div
              className={`aspect-[3/4] overflow-hidden rounded-2xl bg-white/5 ${hoverEffectClassName(settings.hoverEffect)}`}
              style={hoverEffectGlowStyle(settings.hoverEffect, settings.accentColor)}
            >
              {photo ? <><PhotoToneDefs photo={target.photos?.[0]} /><img loading="lazy" src={photo} {...photoSrcSet(target.photos?.[0], FEATURE_PHOTO_SIZES)} decoding="async" className="w-full h-full object-cover" style={framingStyle(target.photos?.[0])} alt={target.title} /></> : <NoPhoto title={target.title} />}
            </div>
            <div className="space-y-5">
              <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50" style={bStyle(settings)}>{settings.eyebrow ?? fb("FeaturedProductSection.eyebrow")}</p>
              <h2 className="text-3xl md:text-4xl font-bold text-white" style={hStyle(settings)}>{target.title}</h2>
              {target.subtitle && <p className="text-white/60" style={bStyle(settings)}>{target.subtitle}</p>}
              <p className="text-2xl font-bold text-white" style={bStyle(settings)}>{formatBookPrice(target)}</p>
              <p className="text-white/60 text-sm leading-relaxed line-clamp-4" style={bStyle(settings)}>{target.description || ""}</p>
              <MagneticButton
                magnetic={!!settings.btnMagnetic}
                onClick={() => onProductClick?.(target)}
                className="px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
                style={{ backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) }}
              >
                {settings.ctaText ?? fb("FeaturedProductSection.ctaText")}
              </MagneticButton>
            </div>
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// REFERENCE PRODUCT GRID
// ──────────────────────────────

const productSlug = (book: any) => book?.slug || book?.title?.toLowerCase?.().replace(/[^a-z0-9]+/g, "-");

// Every catalog-driven section picks its books through one rule
// (features/site/merchandising.ts `selectBooks`: all / featured / picked / category /
// newest / on sale / pre-orders, plus sort). The shop's categories come from the page design.
function useSectionBooks(books: any[], settings: any): any[] {
  const design = useSectionDesign();
  // A row of a shop that is still opening already has its products, wrapped things among them (openingDay.ts).
  return Array.isArray(settings.__row) ? settings.__row : selectBooks(books, sectionBookQuery(settings, design?.categories));
}

/** What a product's card carries: its place for the designer, and for a wrapped thing that it can't be pressed. */
const productAttrs = (book: any, idx: number) => ({ ...blockEditAttrs({ id: book.id || productSlug(book) }, idx), ...wrappedAttrs(book) });

// Inline-SVG film grain (fractal noise) — self-contained data URI, safe under
// the GitHub Pages sub-path since no asset request is made.
const GRAIN_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

function GrainOverlay({ opacity }: { opacity?: number }) {
  if (!opacity || opacity <= 0) return null;
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none mix-blend-overlay"
      style={{ backgroundImage: GRAIN_BG, backgroundSize: "160px", opacity: Math.min(1, opacity) }}
    />
  );
}

export function ProductGridHeaderSection({ settings, books, onProductClick, enableAnimations }: any) {
  const name = useShopName();
  const { formatBookPrice } = useCurrency();
  const candidates = useSectionBooks(books, settings);
  const limit = Math.max(1, Math.min(24, settings.productLimit ?? 6));
  const items = candidates.slice(0, limit);
  const cols = Math.max(2, Math.min(6, settings.columnsDesktop ?? 3));
  const mobileCols = Math.max(1, Math.min(3, settings.columnsMobile ?? 1));
  const aspect = aspectRatioValue(settings.imageAspectRatio, "1 / 1");
  const text = settings.textColor || "#ffffff";
  const rule = settings.ruleColor || "#B1B1AA";
  const bg = settings.backgroundColor || "#000000";
  const fit = settings.imageFit === "contain" ? "contain" : "cover";
  const focal = `${Math.max(0, Math.min(100, settings.focalX ?? 50))}% ${Math.max(0, Math.min(100, settings.focalY ?? 50))}%`;

  return (
    <section style={{ background: bg, color: text }}>
      <style>{`
        .reference-product-grid-${settings.__sectionId || "section"} {
          grid-template-columns: repeat(${mobileCols}, minmax(0, 1fr));
        }
        @media (min-width: 1024px) {
          .reference-product-grid-${settings.__sectionId || "section"} {
            grid-template-columns: repeat(${cols}, minmax(0, 1fr));
          }
        }
      `}</style>
      <div className={`px-6 py-8 mx-auto ${mw(settings, "max-w-7xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className="flex items-start justify-between gap-6">
            <h2
              className="font-black tracking-tight leading-none"
              data-theme-field="title"
              style={{ fontSize: `clamp(${settings.mastheadMobile ?? 38}px, 5vw, ${settings.mastheadDesktop ?? 58}px)`, ...hStyle(settings) }}
            >
              {settings.title ?? fb("ProductGridHeaderSection.title", name)}
            </h2>
            <p className="text-lg md:text-2xl font-black whitespace-nowrap" data-theme-field="cartTotalText">
              {[settings.cartLabel ?? fb("ProductGridHeaderSection.cartLabel"), settings.cartTotalText ?? fb("ProductGridHeaderSection.cartTotalText")].filter(Boolean).join(" | ")}
            </p>
          </div>
          <div className="mt-6" style={{ borderTop: `${settings.headerRuleWidth ?? 4}px solid ${rule}` }} />
          <div className="py-5 flex flex-wrap font-black text-base" data-studio-gap="navGap" style={{ gap: settings.navGap ?? 40 }}>
            {(settings.navText ?? fb("ProductGridHeaderSection.navText"))
              .split("·")
              .map((label: string, idx: number) => (
                <span key={idx} data-theme-field={idx === 0 ? "navText" : undefined}>{label.trim()}</span>
              ))}
          </div>
          <div style={{ borderTop: `${settings.headerRuleWidth ?? 4}px solid ${rule}` }} />
        </AnimationContainer>
        <div
          className={`reference-product-grid-${settings.__sectionId || "section"} grid mt-6`}
          data-studio-gap="gridGap" data-studio-row-gap="rowGap" style={{ columnGap: settings.gridGap ?? 18, rowGap: settings.rowGap ?? 54 }}
        >
          {items.map((book: any, idx: number) => {
            const onSale = showsSale(book);
            const price = displayPrice(book);
            return (
              <AnimationContainer className="min-w-0" key={book.id || idx} enabled={enableAnimations} delay={idx * 0.04}>
                <a
                  href={productCardHref(book)}
                  onClick={(e) => followInPage(e, () => onProductClick?.(book))}
                  {...productAttrs(book, idx)}
                  className="fm-card group block w-full min-w-0 text-left"
                >
                  <div className="relative overflow-hidden bg-white/5" style={{ aspectRatio: aspect }}>
                    {book.photos?.[0]?.url ? (
                      <img
                        src={book.photos[0].url}
                        {...photoSrcSet(book.photos[0], gridPhotoSizes([{ from: 0, cols: mobileCols }, { from: 1024, cols }], { photo: book.photos[0], frame: aspect, cover: fit === "cover" }))}
                        alt={book.title}
                        loading={settings.__nearTop && idx === 0 ? "eager" : "lazy"}
                        decoding="async"
                        className="w-full h-full transition-transform duration-700 group-hover:scale-105"
                        style={{ objectFit: fit, objectPosition: focal, ...framingStyle(book.photos[0]) }}
                      />
                    ) : <NoPhoto title={book.title} />}
                    <PhotoToneDefs photo={book.photos?.[0]} />
                    {settings.showBadges !== false && onSale && (
                      <span
                        className="absolute top-3 right-3 rounded-full px-4 py-3 text-[10px] font-black"
                        style={{ background: settings.badgeColor || "var(--badge-bg-primary, #e8402a)", color: settings.badgeTextColor || "var(--badge-text-primary, #100f0d)" }}
                      >
                        {settings.saleLabel ?? fb("ProductGridHeaderSection.saleLabel")}
                      </span>
                    )}
                  </div>
                  {/* fm-card-*: Studio › Style › Product cards & grid (title/price colour, size, font) applies here too. */}
                  <h3 className="fm-card-title mt-3 text-lg md:text-xl font-black leading-tight" style={{ color: text, textTransform: settings.titleTransform || "none" }}>
                    {book.title}
                  </h3>
                  {settings.showPrices !== false && price > 0 && (
                    <p className="fm-card-price-wrap mt-1 text-lg" style={{ color: text }}>
                      <span className="fm-card-price">{formatBookPrice(book)}</span>
                    </p>
                  )}
                </a>
              </AnimationContainer>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// COVER CAROUSEL HERO — full-height hero auto-cycling through book covers
// with a serif wordmark overlay, violet duotone and film grain.
// ──────────────────────────────

export function ProductCoverCarouselSection({ settings, books, onCtaClick }: any) {
  const sc = useSectionCopy();
  const name = useShopName();
  const covers = useSectionBooks(books, settings)
    .map((book: any) => ({ id: book.id || productSlug(book), url: book.photos?.[0]?.url, title: book.title }))
    .filter((c: any) => !!c.url)
    .slice(0, Math.max(1, Math.min(24, settings.productLimit ?? 12)));
  const [active, setActive] = useState(0);
  const autoplayMs = Math.max(1500, settings.autoplayMs ?? 4000);

  // A dot press restarts the wait; pointing at or tabbing into the carousel pauses it.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (covers.length <= 1 || hovered || focused) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % covers.length), autoplayMs);
    return () => clearTimeout(t);
  }, [active, covers.length, autoplayMs, hovered, focused]);

  const height =
    settings.height === "full" ? "100vh" : settings.height === "medium" ? "70vh" : "min(88vh, 780px)";
  const current = covers.length ? active % covers.length : 0;
  const scrim = Math.max(0, Math.min(1, settings.scrimOpacity ?? 0.55));
  const overlayColor = settings.colorOverlay || "";
  const overlayOpacity = Math.max(0, Math.min(1, settings.colorOverlayOpacity ?? 0.3));

  return (
    <section
      className="relative w-full overflow-hidden"
      style={{ height, minHeight: 420, ...bgStyle(settings) }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    >
      {covers.length === 0 ? (
        // Owner guidance: shown in the Studio preview only, never to shoppers.
        inStudioPreview() ? (
          <div className="absolute inset-0 flex items-center justify-center text-white/30 text-xs uppercase tracking-widest">
            Add photos to your products to fill this carousel
          </div>
        ) : null
      ) : (
        covers.map((cover: any, i: number) => (
          <div
            key={cover.id || i}
            className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
            style={{ opacity: i === current ? 1 : 0 }}
            aria-hidden={i !== current}
          >
            <img
              src={cover.url}
              alt={i === current ? cover.title || "" : ""}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        ))
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: `linear-gradient(180deg, rgba(var(--overlay-rgb, 0, 0, 0),${scrim * 0.18}) 0%, rgba(var(--overlay-rgb, 0, 0, 0),${scrim}) 60%, rgba(var(--overlay-rgb, 0, 0, 0),${Math.min(1, scrim * 1.75)}) 100%)` }}
      />
      {overlayColor && overlayOpacity > 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: overlayColor, opacity: overlayOpacity, mixBlendMode: settings.colorOverlayBlend === false ? undefined : ("color" as any) }}
        />
      )}
      <GrainOverlay opacity={settings.grainOpacity ?? 0.45} />
      <div className="absolute left-6 right-6 bottom-12 md:left-12 md:right-12 z-10">
        <h1
          className="text-white leading-none tracking-tight"
          style={{
            fontStyle: settings.titleItalic === false ? undefined : "italic",
            fontSize: "clamp(2.8rem, 8vw, 6.5rem)",
            lineHeight: 0.95,
            ...hStyle(settings),
            // Always light: this text sits on the image scrim, not on the theme background.
            color: settings.slideTextColor || "#ffffff",
          }}
          data-theme-field="title"
        >
          {settings.title ?? fb("ProductCoverCarouselSection.title", name)}
        </h1>
        {settings.tagline && (
          <p className="mt-3.5 text-[15px] max-w-lg" style={{ ...bStyle(settings), color: settings.taglineColor || "rgba(255,255,255,0.88)" }} data-theme-field="tagline">
            {settings.tagline}
          </p>
        )}
        {settings.ctaText && (
          <MagneticButton
            magnetic={!!settings.btnMagnetic}
            onClick={() => followBannerLink(settings.ctaUrl, onCtaClick)}
            className="mt-6 px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
            style={{ backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #ffffff)", ...btnS(settings) }}
          >
            <span data-theme-field="ctaText">{settings.ctaText}</span>
          </MagneticButton>
        )}
      </div>
      {settings.showDots !== false && covers.length > 1 && (
        <div className="absolute right-6 bottom-12 md:right-12 z-10 flex gap-2">
          {covers.map((cover: any, i: number) => (
            <button
              key={cover.id || i}
              onClick={() => setActive(i)}
              aria-label={sc("sectionGoToCover", { n: i + 1 })}
              aria-current={i === current}
              className={`h-2 rounded-full transition-all ${i === current ? "w-5" : "w-2"}`}
              style={{ backgroundColor: settings.slideTextColor || "#ffffff", opacity: i === current ? 1 : 0.45 }}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ──────────────────────────────
// SHOWCASE PRODUCT GRID — editorial book grid with category tags, quick-add
// and duotone/grain cover treatment.
// ──────────────────────────────

/** A product's sizes as one quiet line ("XS S M L XL"), from its Size option; empty when it has none. */
function cardSizes(book: any): string {
  const size = productOptions(book).find((o: any) => /^sizes?$/i.test(String(o?.name || "").trim()));
  return size ? size.values.slice(0, 8).join("\u2002") : "";
}

/** Says why a row shows the newest products: the shop has none of what the starter's row asks for. */
function StandInNote({ waiting }: { waiting: unknown }) {
  if (!useDesigning()) return null;
  return <p className="mt-2 text-sm fm-muted">{typeof waiting === "string" ? `Your shop has nothing in “${waiting}” yet, so shoppers see your newest products here. Choose a shop category for this row to change it.` : "Shoppers see your newest products here until you choose which ones this row shows."}</p>;
}

/** Where a layout wants a photo it doesn't have yet: shown only while editing in the designer; a click opens Choose a photo. */
function PhotoSlot({ field, words = "Add a photo", more }: { field: string; words?: string; more?: boolean }) {
  if (!useDesigning()) return null;
  return <button type="button" className={`fm-photo-slot${more ? " fm-photo-slot-more" : ""}`} data-photo-slot={field}><span aria-hidden="true">+</span>{words}</button>;
}

/** A price list, a list of classes or a team with nobody in it yet: shoppers never see it, and the designer says what it waits for. */
function NoServicesYet({ settings, people }: { settings: any; people?: boolean }) {
  if (!useDesigning()) return null;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        {settings.title && <h2 className="text-2xl tracking-tight" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
        <p className="mt-3 text-sm fm-muted">{people ? "Nobody is on your team list yet. Shoppers see this part once you add someone in Bookings." : "No services here yet. Shoppers see this part once you add one."}</p>
      </div>
    </section>
  );
}

/** A product row with nothing in it: shoppers never see its bare heading, and Studio says what it is waiting for. */
function EmptyProductRow({ settings }: any) {
  if (!useDesigning()) return null;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        {settings.title && <h2 className="text-2xl tracking-tight" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
        <p className="mt-3 text-sm fm-muted">No products here yet. Shoppers see this row once it has one.</p>
      </div>
    </section>
  );
}

export function ProductShowcaseGridSection({ settings, books, onProductClick, enableAnimations }: any) {
  const sc = useSectionCopy();
  const design = useSectionDesign() || {};
  const { formatBookPrice } = useCurrency();
  const { addToCart } = useCart();
  const [quickViewBook, setQuickViewBook] = useState<any>(null);
  const found = useSectionBooks(books, settings);
  const items = found.slice(0, Math.max(1, Math.min(24, settings.productLimit ?? 12)));
  const room = Math.max(1, Math.min(6, settings.columnsDesktop ?? 3));
  // One, two or three products share the width instead of standing beside a hole (Studio › Product cards › Grid). A row with
  // a big photo keeps two places for it.
  const fit = design?.fitFewProducts !== false, withLead = Boolean(settings.leadImageUrl) && room >= 3;
  const cols = withLead ? (fit && room > 3 && items.length > 0 && items.length <= 2 ? 3 : room) : fittedColumns(items.length, room, fit);
  const alone = !withLead && cols === 1 && room > 1;
  const mobileCols = items.length === 1 && fit ? 1 : Math.max(1, Math.min(2, settings.columnsMobile ?? 1));
  // Two tall photos as wide as half a screen would fill it twice over.
  const aspect = aspectRatioValue(cols < room && cols <= 2 && !withLead ? "1:1" : settings.imageAspectRatio, "4 / 5");
  const overlayColor = settings.overlayColor || "";
  const overlayOpacity = Math.max(0, Math.min(1, settings.overlayOpacity ?? 0.22));
  const showHoverPhoto = design?.showCardHoverPhoto === true;
  const showSwatches = design?.showCardSwatches === true;
  const showQuickView = design?.showQuickView === true;
  const gridId = `showcase-grid-${settings.__sectionId || "section"}`;
  // Gallery's Limestone Plinth (2 December 2026): the first two cards hang staggered like pieces on a wall (computers),
  // each card can carry its number (01, 02…), phones can show fewer cards, and a link can sit beside the heading.
  const stagger = settings.stagger === true && items.length > 1 && cols === room;
  const numbered = settings.cardNumbers === true;
  const phoneLimit = Math.max(0, Math.min(24, Number(settings.productLimitMobile) || 0));
  const span = 12 / ([1, 2, 3, 4, 6].includes(cols) ? cols : 3);
  // Warehouse's Pure White Index (2 December 2026): "Ruled" cards share hairlines like a table (photo flush, the name and
  // price in a row under it), and each card can list its sizes beside the colour dots.
  const ruled = settings.gridStyle === "ruled";
  const showSizes = settings.showSizes === true;

  // "Plain" (23 December 2026): no gap round the page, a heading at reading size, and cards that touch the edges. A big
  // photo can take the space of four cards on either side. CSS `.fm-showcase-plain`, `.fm-showcase-lead`.
  const plain = settings.gridStyle === "plain";
  const lead = settings.leadImageUrl && cols >= 3 ? (
    <a href={siteHref(settings.leadLinkUrl || settings.linkUrl || "/collections/all")} className={`fm-showcase-lead${settings.leadSide === "right" ? " fm-showcase-lead-right" : ""}`}>
      <StyledImage src={settings.leadImageUrl} settings={settings} fieldKey="leadImageUrl" loading="lazy" decoding="async" sizes="(min-width: 1024px) 50vw, 100vw" alt={settings.leadImageAlt || ""} />
    </a>
  ) : null;

  const openBook = (book: any) => onProductClick?.(book);

  if (!items.length && !lead) return <EmptyProductRow settings={settings} />;
  // "Wall" (29 December 2026): the products fill the page in cells that share their lines (features/site/ProductWall.tsx).
  if (settings.gridStyle === "wall") return items.length ? (
    <ProductWallSection settings={settings} products={found} allProducts={books} design={design} hrefOf={productCardHref} linkHref={siteHref} onOpen={openBook} follow={followInPage}
      viewLabel={(title) => sc("sectionViewBook", { title })} headStyle={hStyle(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
      attrsOf={(book, idx) => productAttrs(book, idx)} standIn={settings.__standIn && !settings.__samples ? <StandInNote waiting={settings.__standIn} /> : null} />
  ) : <EmptyProductRow settings={settings} />;
  // "Colour band" (29 December 2026): the row is one full-width band of colour, a large word behind standing products (ColourBands.tsx).
  if (settings.gridStyle === "band") return items.length ? (
    <ColourBandSection settings={settings} products={found} design={design} hrefOf={productCardHref} linkHref={siteHref} onOpen={openBook} follow={followInPage}
      viewLabel={(title) => sc("sectionViewBook", { title })} headStyle={hStyle(settings)} spacing={spacingStyle(settings)}
      attrsOf={(book, idx) => productAttrs(book, idx)} standIn={settings.__standIn && !settings.__samples ? <StandInNote waiting={settings.__standIn} /> : null} />
  ) : <EmptyProductRow settings={settings} />;
  // "Big list" (29 December 2026): one ruled line per product, its name very large, the photo breaking out of the line (ProductRows.tsx).
  if (settings.gridStyle === "rows") return items.length ? (
    <ProductRowsSection settings={settings} products={found} allProducts={books} design={design} hrefOf={productCardHref} linkHref={siteHref} onOpen={openBook} follow={followInPage}
      viewLabel={(title) => sc("sectionViewBook", { title })} headStyle={hStyle(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
      attrsOf={(book, idx) => productAttrs(book, idx)} standIn={settings.__standIn && !settings.__samples ? <StandInNote waiting={settings.__standIn} /> : null} />
  ) : <EmptyProductRow settings={settings} />;
  // "On one line" (29 December 2026): the products side by side on one floor, to one scale where they say their size (RoomScene.tsx).
  if (settings.gridStyle === "line") return items.length ? (
    <ProductLineSection settings={settings} products={found} design={design} hrefOf={productCardHref} linkHref={siteHref} onOpen={openBook} follow={followInPage}
      viewLabel={(title) => sc("sectionViewBook", { title })} headStyle={hStyle(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
      attrsOf={(book, idx) => productAttrs(book, idx)} standIn={settings.__standIn && !settings.__samples ? <StandInNote waiting={settings.__standIn} /> : null} />
  ) : <EmptyProductRow settings={settings} />;
  // "Half and half" (29 December 2026): a picture on one half, the products as ruled rows on the other (Halves.tsx).
  if (settings.gridStyle === "halves") return items.length ? (
    <HalfListSection settings={settings} products={found} design={design} hrefOf={productCardHref} linkHref={siteHref} onOpen={openBook} follow={followInPage}
      viewLabel={(title) => sc("sectionViewBook", { title })} headStyle={hStyle(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
      picture={settings.leadImageUrl ? <div className="fm-hv-side"><StyledImage src={settings.leadImageUrl} settings={settings} fieldKey="leadImageUrl" loading={settings.__nearTop ? "eager" : "lazy"} fetchPriority={settings.__nearTop ? "high" : undefined} decoding="async" sizes="(min-width: 768px) 50vw, 100vw" alt={settings.leadImageAlt || ""} /></div> : null}
      attrsOf={(book, idx) => productAttrs(book, idx)} standIn={settings.__standIn && !settings.__samples ? <StandInNote waiting={settings.__standIn} /> : null} />
  ) : <EmptyProductRow settings={settings} />;
  // "Names" (24 December 2026): the products as a list of large names and prices, beside one photo. CSS `.fm-names*`.
  if (settings.gridStyle === "names") {
    const photo = settings.leadImageUrl
      ? <StyledImage src={settings.leadImageUrl} settings={settings} fieldKey="leadImageUrl" loading="lazy" decoding="async" sizes="(min-width: 768px) 45vw, 100vw" alt={settings.leadImageAlt || ""} />
      : null;
    return (
      <section style={bgStyle(settings)}>
        <div className="fm-names-in" data-studio-spacing="" data-photo={photo ? "" : undefined} data-side={settings.leadSide === "right" ? "right" : undefined} style={spacingStyle(settings)}>
          {photo && (settings.leadLinkUrl ? <a href={siteHref(settings.leadLinkUrl)} className="fm-names-photo">{photo}</a> : <div className="fm-names-photo">{photo}</div>)}
          <div className="min-w-0">
            {settings.title && <h2 className="fm-names-head" style={hStyle(settings)} data-theme-field={settings.__standIn ? undefined : "title"}>{settings.title}</h2>}
            <ul className="fm-names-list">
              {items.map((book: any, idx: number) => (
                <li key={book.id || idx} {...productAttrs(book, idx)}>
                  <a href={productCardHref(book)} onClick={(e) => followInPage(e, () => openBook(book))} className="fm-names-row">
                    <span className="fm-names-name">{book.title}</span>
                    {settings.showPrices !== false && <span className="fm-names-price">{formatBookPrice(book)}</span>}
                  </a>
                </li>
              ))}
            </ul>
            {settings.linkText && <a href={siteHref(settings.linkUrl || "/collections/all")} className="fm-names-more"><span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span></a>}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={plain ? "fm-showcase-plain" : undefined} style={bgStyle(settings)}>
      <style>{`
        .${gridId} { grid-template-columns: repeat(${mobileCols}, minmax(0, 1fr)); }
        @media (min-width: 1024px) { .${gridId} { grid-template-columns: repeat(${cols}, minmax(0, 1fr)); } }${stagger ? `
        @media (min-width: 1024px) { .${gridId}.fm-showcase-stagger { grid-template-columns: repeat(12, minmax(0, 1fr)); } .${gridId}.fm-showcase-stagger > * { grid-column: span ${span}; } }` : ""}${phoneLimit ? `
        @media (max-width: 1023px) { .${gridId} > :nth-child(n + ${phoneLimit + (settings.leadImageUrl && cols >= 3 ? 2 : 1)}) { display: none; } }` : ""}
      `}</style>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || settings.title || settings.note || settings.linkText) && (
            <div className="fm-showcase-head mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div className="min-w-0">
                {settings.eyebrow && (
                  <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">
                    {settings.eyebrow}
                  </p>
                )}
                {settings.title && (
                  <h2 className={plain ? "fm-plain-head" : "text-3xl md:text-4xl tracking-tight"} style={hStyle(settings)} data-theme-field={settings.__standIn ? undefined : "title"}>
                    {settings.title}
                  </h2>
                )}
                {settings.__standIn && !settings.__samples && <StandInNote waiting={settings.__standIn} />}
              </div>
              {settings.note && <p className="fm-showcase-note" data-theme-field="note">{settings.note}</p>}
              {settings.linkText && (
                <a href={siteHref(settings.linkUrl || "/collections/all")} className="fm-showcase-link text-[13px] underline underline-offset-4 decoration-1 whitespace-nowrap">
                  <span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span>
                </a>
              )}
            </div>
          )}
        </AnimationContainer>
        <div className={`${gridId} grid gap-6${stagger ? " fm-showcase-stagger" : ""}${numbered ? " fm-showcase-numbered" : ""}${ruled ? " fm-showcase-ruled" : ""}${alone ? " fm-showcase-one" : ""}`}>
          {lead}
          {items.map((book: any, idx: number) => {
            const onSale = showsSale(book);
            // Books sold in editions are added as an in-stock edition (see buyable.ts).
            const quick = quickAddChoice(book);
            const soldOut = !quick.inStock;
            const category = book.categories?.[0] || "";
            return (
              <AnimationContainer className="min-w-0" key={book.id || idx} enabled={enableAnimations} delay={idx * 0.05}>
                {/* The card's link lies over the whole card, so the card opens the product, can be opened in a new tab and is
                    followed by search engines; the "+" button sits above it (a button can't sit inside a link). */}
                <div
                  {...productAttrs(book, idx)}
                  className="fm-card group relative min-w-0"
                >
                  <a
                    href={productCardHref(book)}
                    aria-label={sc("sectionViewBook", { title: book.title })}
                    onClick={(e) => followInPage(e, () => openBook(book))}
                    className="absolute inset-0 z-[1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                  />
                  <div className="relative overflow-hidden rounded-[2px] bg-white/5" style={{ aspectRatio: aspect }}>
                    {book.photos?.[0]?.url ? (
                      <img
                        src={book.photos[0].url}
                        {...photoSrcSet(book.photos[0], gridPhotoSizes([{ from: 0, cols: mobileCols }, { from: 1024, cols }], { photo: book.photos[0], frame: aspect }))}
                        alt={book.title}
                        // Right under the opening, the first photo is already on a phone's first screen, so it doesn't wait.
                        loading={settings.__nearTop && idx === 0 ? "eager" : "lazy"}
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        style={framingStyle(book.photos[0])}
                      />
                    ) : <NoPhoto title={book.title} />}
                    <PhotoToneDefs photo={book.photos?.[0]} />
                    {showHoverPhoto && !soldOut && (() => {
                      const second = cardHoverPhoto(book);
                      return second ? (
                        <CardHoverPhoto
                          photo={second}
                          sizes={gridPhotoSizes([{ from: 0, cols: mobileCols }, { from: 1024, cols }], { photo: second, frame: aspect })}
                          className="object-cover transition-[opacity,transform] duration-500 group-hover:scale-105 motion-reduce:transition-none"
                        />
                      ) : null;
                    })()}
                    {overlayColor && overlayOpacity > 0 && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{ backgroundColor: overlayColor, opacity: overlayOpacity, mixBlendMode: settings.overlayBlend === false ? undefined : ("color" as any) }}
                      />
                    )}
                    <GrainOverlay opacity={settings.grainOpacity ?? 0.35} />
                    {settings.showCategoryTag !== false && category && (
                      <span
                        className="absolute left-3 top-3 rounded-[2px] px-2 py-1 text-[10px] font-bold tracking-[0.12em] uppercase"
                        style={{ background: settings.tagBg || "rgba(0,0,0,0.7)", color: settings.tagText || "rgba(255,255,255,0.75)" }}
                      >
                        {category}
                      </span>
                    )}
                    {/* Quick view trigger on hover/focus/touch when Quick view is enabled */}
                    {showQuickView && (
                      <button
                        type="button"
                        aria-label={`${sc("quickViewButton")}: ${book.title}`}
                        onClick={(e: any) => { e.stopPropagation(); setQuickViewBook(book); }}
                        aria-haspopup="dialog"
                        className="absolute z-[2] right-3 top-3 w-8 h-8 max-md:before:absolute max-md:before:-inset-1.5 max-md:before:content-[''] border flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 transition-opacity"
                        style={{
                          borderRadius: "9999px",
                          backgroundColor: "var(--bg-color, #111111)",
                          color: "rgb(var(--fg-rgb, 255, 255, 255))",
                          borderColor: "rgba(var(--border-rgb, 255, 255, 255), 0.35)",
                        }}
                      >
                        <Eye size={14} aria-hidden="true" />
                      </button>
                    )}
                    {/* Coming soon books have nothing to add yet: the card links to their page and its signup. */}
                    {settings.showQuickAdd !== false && !soldOut && hasChoices(book) ? (
                      <a href={productCardHref(book)} aria-label={`${sc("quickAddChoose")}: ${book.title}`} onClick={(e) => { e.stopPropagation(); followInPage(e, () => onProductClick?.(book)); }}
                        className="absolute z-[2] right-3 bottom-3 w-8 h-8 max-md:before:absolute max-md:before:-inset-1.5 max-md:before:content-[''] rounded-full border text-base leading-none flex items-center justify-center transition-colors border-white/30 bg-black/70 text-white hover:border-transparent">
                        +
                      </a>
                    ) : settings.showQuickAdd !== false && !quick.comingSoon && (
                      <button
                        type="button"
                        aria-label={sc(soldOut ? "sectionSoldOutAria" : "sectionQuickAddAria", { title: book.title })}
                        disabled={soldOut}
                        onClick={(e: any) => {
                          e.stopPropagation();
                          if (!soldOut && !addToCart(book, quick.variant)) {
                            // Loaded only when needed: section renderers are also imported by server-side tests and the prerender.
                            const message = sc("addToBagFailed");
                            import("react-hot-toast").then((mod) => mod.default.error(message)).catch(() => {});
                          }
                        }}
                        className={`absolute z-[2] right-3 bottom-3 w-8 h-8 max-md:before:absolute max-md:before:-inset-1.5 max-md:before:content-[''] rounded-full border text-base leading-none flex items-center justify-center transition-colors ${
                          soldOut
                            ? "opacity-40 cursor-not-allowed border-white/20 bg-black/60 text-white/60"
                            : "border-white/30 bg-black/70 text-white hover:border-transparent"
                        }`}
                        onMouseEnter={(e: any) => { if (!soldOut) e.currentTarget.style.backgroundColor = "var(--accent, #e8402a)"; }}
                        onMouseLeave={(e: any) => { e.currentTarget.style.backgroundColor = ""; }}
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="fm-showcase-meta mt-2.5 flex max-md:flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    {numbered && <span className="fm-showcase-number" aria-hidden="true">{String(idx + 1).padStart(2, "0")}</span>}
                    <h3 className="fm-card-title min-w-0 text-[17px] leading-snug" style={hStyle(settings)}>{book.title}</h3>
                    {settings.showPrices !== false && (
                      <p className="fm-card-price-wrap text-sm fm-muted">
                        {onSale ? (
                          <>
                            <span className="fm-card-price-old whitespace-nowrap line-through opacity-60 mr-1.5">{formatBookPrice(book, true)}</span><wbr />
                            <span className="fm-card-price whitespace-nowrap">{formatBookPrice(book)}</span>
                          </>
                        ) : (
                          <span className="fm-card-price whitespace-nowrap">{formatBookPrice(book)}</span>
                        )}
                      </p>
                    )}
                  </div>
                  <CardLines design={design} product={book} />
                  {settings.showFormatLine !== false && book.format && (
                    <p className="mt-0.5 text-xs fm-muted">{book.format}</p>
                  )}
                  {showSizes ? (() => {
                    const sizes = cardSizes(book);
                    return (showSwatches || sizes) ? (
                      <div className="fm-showcase-extras">
                        {showSwatches ? <CardSwatches product={book} design={design} /> : <span />}
                        {sizes && <p className="fm-showcase-sizes fm-muted">{sizes}</p>}
                      </div>
                    ) : null;
                  })() : showSwatches && (
                    <CardSwatches product={book} design={design} centered={design?.cardDesign === "centred"} />
                  )}
                </div>
              </AnimationContainer>
            );
          })}
        </div>
      </div>
      {quickViewBook && <QuickView book={quickViewBook} design={design} onClose={() => setQuickViewBook(null)} />}
    </section>
  );
}

// ──────────────────────────────
// STAFF NOTES TABLE — books-driven editorial table; rows open the book.
// ──────────────────────────────

export function StaffNotesTableSection({ settings, books, onProductClick, enableAnimations }: any) {
  const sc = useSectionCopy();
  const rows = resolveStaffNoteRows(settings.items || settings.blocks || [], books, settings.fallbackLimit ?? 8);
  const showCategory = settings.showCategory !== false;
  const showFormat = settings.showFormat !== false;
  const open = (book: any) => onProductClick?.(book);

  return (
    <section style={{ ...(settings.backgroundColor ? { backgroundColor: settings.backgroundColor } : {}), ...bgStyle(settings) }}>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.title && (
            <h2 className="text-3xl md:text-4xl tracking-tight mb-8" style={hStyle(settings)} data-theme-field="title">
              {settings.title}
            </h2>
          )}
        </AnimationContainer>
        {rows.length === 0 ? (
          // Owner guidance: shown in the Studio preview only, never to shoppers.
          inStudioPreview() ? <p className="py-12 text-center text-sm fm-muted">Add notes to your products to fill this table.</p> : null
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left py-3 px-2 text-[11px] font-bold tracking-[0.12em] fm-muted">{settings.colTitleLabel ?? fb("StaffNotesTableSection.colTitleLabel")}</th>
                  {showCategory && <th className="text-left py-3 px-2 text-[11px] font-bold tracking-[0.12em] fm-muted">{settings.colCategoryLabel ?? fb("StaffNotesTableSection.colCategoryLabel")}</th>}
                  {showFormat && <th className="text-left py-3 px-2 text-[11px] font-bold tracking-[0.12em] fm-muted">{settings.colFormatLabel ?? fb("StaffNotesTableSection.colFormatLabel")}</th>}
                  <th className="text-left py-3 px-2 text-[11px] font-bold tracking-[0.12em] fm-muted">{settings.colNoteLabel ?? fb("StaffNotesTableSection.colNoteLabel")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ book, note }, idx) => (
                  <tr
                    key={book.id || idx}
                    className="border-b border-white/10 cursor-pointer transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.06] outline-none"
                    tabIndex={0}
                    aria-label={sc("sectionViewBook", { title: book.title })}
                    onClick={() => open(book)}
                    onKeyDown={(e: any) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        open(book);
                      }
                    }}
                  >
                    <td className="py-3.5 px-2 text-base" style={hStyle(settings)}>{book.title}</td>
                    {showCategory && <td className="py-3.5 px-2 text-[13px] fm-muted">{book.categories?.[0] || ""}</td>}
                    {showFormat && <td className="py-3.5 px-2 text-[13px] fm-muted">{book.format || ""}</td>}
                    <td className="py-3.5 px-2 text-[13px] fm-muted">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

// ──────────────────────────────
// EPHEMERA ROW — decorative pure-CSS publishing objects.
// ──────────────────────────────

function shadeColor(hex: string, amount: number): string {
  const m = /^#?([a-f\d]{6})$/i.exec(hex || "");
  if (!m) return hex || "#e8402a";
  const num = parseInt(m[1], 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) + amount);
  const g = clamp(((num >> 8) & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function EphemeraObject({ item, settings = {} }: { item: any; settings?: any }) {
  const ink = settings.ephemeraInkColor || "#0a0910";
  const film = settings.ephemeraFilmColor || "#2a1a06";
  const color = item.color || "#e8402a";
  const rotation = `rotate(${Math.max(-12, Math.min(12, item.rotation ?? -3))}deg)`;
  const shadow = "0 10px 24px rgba(0,0,0,0.4)";
  switch (item.kind) {
    case "negative":
      return (
        <div className="relative w-[170px] h-28 rounded-[2px] overflow-hidden" style={{ background: film, boxShadow: shadow, transform: rotation }}>
          <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, transparent 0 30px, rgba(var(--overlay-rgb, 0, 0, 0), 0.5) 30px 32px)" }} />
          <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${color}59, transparent 30%, transparent 70%, ${color}59)` }} />
        </div>
      );
    case "seal":
      return (
        <div
          className="w-[90px] h-[90px] rounded-full flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${shadeColor(color, 24)}, ${shadeColor(color, -48)} 75%)`,
            boxShadow: `${shadow}, inset 0 2px 6px rgba(var(--fg-rgb, 255, 255, 255), 0.15)`,
            transform: rotation,
          }}
        >
          {item.label && <span className="italic text-[1.4rem] text-white/90" style={{ fontWeight: 600 }}>{item.label}</span>}
        </div>
      );
    case "ribbon":
      return (
        <div
          className="w-[42px] h-[180px]"
          style={{
            background: `linear-gradient(180deg, ${color}, ${shadeColor(color, -60)})`,
            clipPath: "polygon(0 0, 100% 0, 100% 85%, 50% 100%, 0 85%)",
            boxShadow: shadow,
            transform: rotation,
          }}
        />
      );
    case "sticker":
      return (
        <div className="w-[118px] h-[76px] rounded-[2px] p-2 flex flex-col gap-1.5" style={{ background: item.color || settings.ephemeraPaperColor || color, boxShadow: shadow, transform: rotation }}>
          <div className="h-[22px]" style={{ background: `repeating-linear-gradient(90deg, ${ink} 0 2px, transparent 2px 5px)` }} />
          {item.label && <span className="text-[0.55rem] tracking-[0.06em] text-black/90">{item.label}</span>}
        </div>
      );
    case "spine":
    default:
      return (
        <div
          className="w-16 h-[190px] rounded-[2px] flex items-center justify-center"
          style={{
            background: `linear-gradient(200deg, ${shadeColor(color, -100)} 0%, ${color} 60%, ${ink} 100%)`,
            boxShadow: shadow,
            transform: rotation,
          }}
        >
          {item.label && (
            <span className="text-[0.62rem] font-bold tracking-[0.16em] text-white/85 whitespace-nowrap" style={{ writingMode: "vertical-rl" }}>
              {item.label}
            </span>
          )}
        </div>
      );
  }
}

export function EphemeraRowSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const justify = settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center";
  return (
    <section style={bgStyle(settings)} aria-hidden="true">
      <div className={`py-12 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`flex flex-wrap items-end ${justify}`} data-studio-gap="gap" style={{ gap: settings.gap ?? 24 }}>
            {items.map((item: any, idx: number) => (
              <div key={item.id || idx} {...blockEditAttrs(item, idx)}>
                <EphemeraObject item={item} settings={settings} />
              </div>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// CUSTOM HTML
// ──────────────────────────────

export function CustomHTMLSection({ settings }: any) {
  return (
    <section className={settings.fullBleed ? "" : `py-12 px-6 ${mw(settings)} mx-auto`} style={bgStyle(settings)}>
      <div data-theme-field="html" dangerouslySetInnerHTML={{ __html: settings.html || "<!-- Add custom HTML in the editor -->" }} />
    </section>
  );
}


// ──────────────────────────────
// BLOG POSTS
// ──────────────────────────────

function formatArticleDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// "posts" lists the shop's blog posts (Studio › Pages › New post), newest first; "cards" shows the cards typed in the
// section. A section saved before the choice existed keeps its typed cards, and one with none lists the posts.
export const blogSource = (settings: any): "posts" | "cards" =>
  settings?.source === "posts" || settings?.source === "cards" ? settings.source
    : visibleBlocks(settings?.items || settings?.blocks || []).length ? "cards" : "posts";

export function BlogPostsSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const columns = Math.max(1, Math.min(4, settings.columns ?? 3));
  const align = aClass(settings);
  const fromPosts = blogSource(settings) === "posts";
  const sitePages = useSitePages();
  const posts = fromPosts ? latestPosts(sitePages, { limit: settings.postLimit ?? 3, withDrafts: inStudioPreview(), tag: settings.tag || "" }).map(postCard) : [];
  // Tag buttons (the blog page, or Show tag buttons): every tag on a shown post; the chosen one is `tag`.
  const tags = fromPosts && settings.showTagFilter ? allTags(latestPosts(sitePages, { withDrafts: inStudioPreview() })) : [];
  const cards = fromPosts
    ? sampleInPreview(posts, [
      { id: "sample-post", tag: "", title: "Your newest post shows here", date: "", excerpt: "Write posts in the designer › Pages › New post. The newest ones appear here by themselves.", imageUrl: "", linkUrl: "#" },
    ])
    : sampleInPreview(items, [
      { title: "Add an article", date: "", excerpt: "Create article cards in the blocks editor to share news, releases, and reading guides.", imageUrl: "", linkUrl: "#" },
    ]);

  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || settings.title || settings.subtitle) && (
            <div className={`mb-10 ${align}`}>
              {settings.eyebrow && (
                <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50 mb-3" style={bStyle(settings)} data-theme-field="eyebrow">
                  {settings.eyebrow}
                </p>
              )}
              {settings.title && (
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">
                  {settings.title}
                </h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-sm md:text-base text-white/60 leading-relaxed max-w-2xl mx-auto" style={bStyle(settings)} data-theme-field="subtitle">
                  {settings.subtitle}
                </p>
              )}
            </div>
          )}
        </AnimationContainer>

        {tags.length > 0 && (
          <nav className={`mb-8 flex flex-wrap gap-2 ${align.includes("center") ? "justify-center" : ""}`} aria-label={settings.tagNavLabel ?? fb("BlogPostsSection.tagNavLabel")} data-blog-tags="">
            {["", ...tags].map((t) => {
              const on = (settings.tag || "").toLowerCase() === t.toLowerCase();
              return (
                <a key={t || "all"} href={t ? `?tag=${encodeURIComponent(t)}` : "?"} aria-current={on ? "page" : undefined}
                  className={`px-4 py-2 rounded-full text-[10px] tracking-widest uppercase border transition-colors ${on ? "fm-active border-white" : "bg-white/[0.04] text-white/60 border-white/10 hover:border-white/30"}`}>
                  {t || (settings.allTagsText ?? fb("BlogPostsSection.allTagsText"))}
                </a>
              );
            })}
          </nav>
        )}
        {fromPosts && cards.length === 0 && (
          <p className={`text-sm opacity-70 ${align}`} style={bStyle(settings)} data-blog-empty="">{settings.emptyText ?? fb("BlogPostsSection.emptyText")}</p>
        )}
        <div className="grid grid-cols-1 gap-6 md:[grid-template-columns:var(--blog-post-columns)]" style={{ ["--blog-post-columns" as any]: `repeat(${columns}, minmax(0, 1fr))` }}>
          {cards.map((article: any, idx: number) => (
            <AnimationContainer key={article.id || idx} enabled={enableAnimations} delay={idx * 0.05}>
              <article {...(fromPosts ? { "data-blog-post": article.linkUrl } : blockEditAttrs(article, idx))} className="h-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06]">
                <a href={siteHref(article.linkUrl)} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-3xl">
                  <div className="aspect-[4/3] bg-white/5 overflow-hidden">
                    {article.imageUrl ? (
                      <ResponsiveImage src={article.imageUrl} media={article[mediaKey("imageUrl")]} phone={phonePhoto(article, "imageUrl")} sizes="(min-width: 768px) 33vw, 100vw" alt={article.title || fb("BlogPostsSection.article.title")} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-700 hover:scale-105" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/20 text-[10px] font-bold uppercase tracking-[0.3em]">
                        Article Image
                      </div>
                    )}
                  </div>
                  <div className="p-6 md:p-7">
                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
                      {article.tag && <span style={bStyle(settings)} data-theme-field="tag">{article.tag}</span>}
                      {settings.showDates !== false && article.date && <time dateTime={article.date}>{formatArticleDate(article.date)}</time>}
                    </div>
                    <h3 className="mt-4 text-xl font-bold leading-tight text-white" style={hStyle(settings)} data-theme-field="title">{article.title || fb("BlogPostsSection.article.title@1797")}</h3>
                    {settings.showExcerpts !== false && article.excerpt && (
                      <p className="mt-3 text-sm leading-relaxed text-white/60" style={bStyle(settings)} data-theme-field="excerpt">{article.excerpt}</p>
                    )}
                    <span className="mt-6 inline-flex items-center text-[10px] font-bold uppercase tracking-[0.25em] underline underline-offset-4" style={{ color: settings.accentColor || undefined }} data-theme-field="ctaText">
                      {settings.ctaText ?? fb("BlogPostsSection.ctaText")}
                    </span>
                  </div>
                </a>
              </article>
            </AnimationContainer>
          ))}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// COUNTDOWN
// ──────────────────────────────

export function CountdownSection({ settings, books, enableAnimations }: any) {
  // With no date set, count down a fixed day from when the section first showed (not a fresh day each tick).
  const [defaultTarget] = useState(() => Date.now() + 86400000);
  const [now, setNow] = useState(Date.now());
  // Launch day (products round two, step 13): "Counts down to › A book's launch time" follows the picked book's launch
  // time, or the next book to launch; the button goes to that book unless the owner gave it a link of their own.
  const launching: any = settings.countTo === "launch"
    ? (settings.productSlug ? (books || []).find((b: any) => b?.slug === settings.productSlug || b?.id === settings.productSlug) : nextLaunch(books || [], now))
    : null;
  const launchAt = launching ? launchTimeOf(launching) : null;
  // The date box has no time zone: it means the shop's own (Toronto) time, wherever the shopper is.
  const chosen = launchAt ?? (settings.targetDate ? shopInstant(settings.targetDate) : NaN);
  const target = Number.isFinite(chosen) ? chosen : defaultTarget;
  const ctaHref = launching && (!settings.ctaUrl || settings.ctaUrl === "#") ? productHref(launching.slug || launching.id) : siteHref(settings.ctaUrl);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = Math.max(0, target - now);
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const textAlign = aClass(settings);
  const flexAlign = settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center";

  return (
    <section style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 ${textAlign}${MW_MAP[settings.containerWidth] ? ` ${MW_MAP[settings.containerWidth]} mx-auto` : ""}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && (
            <p className={`text-[10px] font-bold tracking-[0.3em] uppercase text-white/60 mb-4 flex items-center gap-2 ${flexAlign}`} style={bStyle(settings)}>
              <Clock size={12} />
              <span data-theme-field="eyebrow">{settings.eyebrow}</span>
            </p>
          )}
          <h2 className="text-3xl md:text-4xl font-bold uppercase text-white mb-2" style={hStyle(settings)} data-theme-field="title">
            {settings.title ?? fb("CountdownSection.title")}
          </h2>
          {settings.subtitle && <p className="text-white/60 mb-8" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
          <div className={`flex gap-4 md:gap-8 mt-8 ${flexAlign}`}>
            {[
              { label: settings.labelDays ?? fb("CountdownSection.labelDays"), v: days },
              { label: settings.labelHours ?? fb("CountdownSection.labelHours"), v: hours },
              { label: settings.labelMinutes ?? fb("CountdownSection.labelMinutes"), v: minutes },
              { label: settings.labelSeconds ?? fb("CountdownSection.labelSeconds"), v: seconds },
            ].map((u) => (
              <div key={u.label} className="text-center">
                <div className="text-4xl md:text-6xl font-black text-white tabular-nums" style={hStyle(settings)}>{String(u.v).padStart(2, "0")}</div>
                <div className="text-[10px] tracking-[0.3em] uppercase text-white/50 mt-1" style={bStyle(settings)}>{u.label}</div>
              </div>
            ))}
          </div>
          {settings.ctaText && (
            <a
              href={ctaHref}
              className="inline-block mt-10 px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
              {...btnP(settings, { backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) })}
            >
              <span data-theme-field="ctaText">{settings.ctaText}</span>
            </a>
          )}
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// NEXT LAUNCH (24 December 2026, Products › Launches): the product coming out next, with its photo, the time left and
// Join the list. Gone from the page when nothing is coming. CSS `.fm-launch*` and `.fm-list*`.
// ──────────────────────────────

const LaunchWords = lazy(() => import("../features/site/extras/pdp-launch-list/LaunchWords"));

export function LaunchSection({ settings, books, enableAnimations }: any) {
  const sc = useSectionCopy();
  const chosen = settings.productSlug ? (books || []).find((b: any) => b?.slug === settings.productSlug || b?.id === settings.productSlug) : null;
  const book: any = settings.productSlug ? (chosen && stillComingSoon(chosen) ? chosen : null) : nextLaunch(books || []);
  const [, arrived] = useState(0);
  if (!book) {
    return inStudioPreview() ? <section style={bgStyle(settings)}><p className="fm-launch-none" data-studio-spacing="" style={spacingStyle(settings)}>{sc("sectionNoLaunch")}</p></section> : null;
  }
  const photo = book.photos?.[0], href = productHref(book.slug || book.id);
  return (
    <section className={`fm-launch${settings.layout === "image-right" ? " fm-launch-flip" : ""}`} style={bgStyle(settings)}>
      <a href={href} className="fm-launch-photo" tabIndex={-1} aria-hidden="true">
        {settings.imageUrl
          ? <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" loading="eager" decoding="async" fetchPriority="high" sizes="(min-width: 768px) 57vw, 100vw" alt="" />
          : photo?.url ? <><PhotoToneDefs photo={photo} /><img src={photo.url} {...photoSrcSet(photo, "(min-width: 768px) 57vw, 100vw")} loading="eager" decoding="async" fetchPriority="high" className="w-full h-full object-cover" style={framingStyle(photo)} alt="" /></> : <NoPhoto />}
      </a>
      <div className="fm-launch-copy" data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && <p className="fm-launch-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          <h2 className="fm-launch-title" style={hStyle(settings)}><a href={href}><span data-theme-field="title">{settings.title || book.title}</span></a></h2>
        </AnimationContainer>
        <Suspense fallback={null}>
          <LaunchWords book={book} settings={settings} words={bStyle(settings)} button={btnS(settings)} onArrive={() => arrived((n) => n + 1)} />
        </Suspense>
      </div>
    </section>
  );
}

// ──────────────────────────────
// CONTACT FORM
// ──────────────────────────────

export function ContactFormSection({ settings, enableAnimations }: any) {
  const pageStyle = useContext(CurrentPageContext)?.pageStyle;
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "", website: "" });
  const set = (k: keyof typeof form) => (e: any) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const fieldCls = "w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 text-white outline-none focus:border-white/30";
  const submit = async (e: any) => {
    e.preventDefault();
    if (status === "sending") return;
    // Bots fill the hidden field; pretend success so they move on.
    if (form.website) { setStatus("sent"); return; }
    // Never send from the Studio preview: show the thank-you state instead, or the error words when the
    // preview's address asks for them (`form=error`), so the owner and the starter checks can see that state too.
    if (typeof window !== "undefined" && /[?&]preview=true/.test(window.location.search)) { setStatus(/[?&]form=error/.test(window.location.search) ? "error" : "sent"); return; }
    setStatus("sending");
    try {
      await submitContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: settings.showPhone ? form.phone.trim() : "",
        subject: settings.showSubject ? form.subject.trim() : "",
        message: form.message.trim(),
        page: typeof window !== "undefined" ? window.location.pathname : "",
      });
      setStatus("sent");
    } catch (err) {
      console.error("Contact form failed", err);
      setStatus("error");
    }
  };
  if (settings.layout === "card") return <ContactCard settings={settings} enableAnimations={enableAnimations} form={form} set={set} status={status} submit={submit} />;
  if (settings.layout === "photo") return <ContactBesidePhoto settings={settings} form={form} set={set} status={status} submit={submit} />;
  // "On the left": the form starts where the page's own words do (PageContentSection's column).
  const left = settings.layout === "left";
  const column = pageStyle?.headerWidth === "full" ? "100%" : pageStyle?.headerWidth || 1200;
  return (
    <section style={bgStyle(settings)}>
      <div className={left ? "fm-contact-left mx-auto px-6 pb-20" : `py-24 px-6 mx-auto ${mw(settings, "max-w-2xl")}`} data-studio-spacing="" style={{ ...(left ? { maxWidth: column } : {}), ...spacingStyle(settings) }}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={left ? "mb-8" : "text-center mb-10"}>
            {settings.eyebrow && (
              <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/50 mb-3" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>
            )}
            <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">
              {settings.title ?? fb("ContactFormSection.title")}
            </h2>
            {settings.subtitle && (
              <p className="text-white/60 mt-3" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
            )}
          </div>
          {status === "sent" ? (
            <div className={left ? "text-white/80 py-4" : "text-center text-white/80 py-12"} role="status" data-theme-field="successMessage">{settings.successMessage ?? fb("ContactFormSection.successMessage")}</div>
          ) : (
            <form className="space-y-3" onSubmit={submit}>
              {/* Honeypot: hidden from people, filled in by spam bots. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set("website")} />
              <input type="text" required maxLength={120} autoComplete="name" aria-label={settings.namePlaceholder ?? fb("ContactFormSection.namePlaceholder")} placeholder={settings.namePlaceholder ?? fb("ContactFormSection.namePlaceholder")} value={form.name} onChange={set("name")} className={fieldCls} />
              <input type="email" required maxLength={254} autoComplete="email" aria-label={settings.emailPlaceholder ?? fb("ContactFormSection.emailPlaceholder")} placeholder={settings.emailPlaceholder ?? fb("ContactFormSection.emailPlaceholder")} value={form.email} onChange={set("email")} className={fieldCls} />
              {settings.showPhone && (
                <input type="tel" maxLength={40} autoComplete="tel" aria-label={settings.phonePlaceholder ?? fb("ContactFormSection.phonePlaceholder")} placeholder={settings.phonePlaceholder ?? fb("ContactFormSection.phonePlaceholder")} value={form.phone} onChange={set("phone")} className={fieldCls} />
              )}
              {settings.showSubject && (
                <input type="text" maxLength={200} aria-label={settings.subjectPlaceholder ?? fb("ContactFormSection.subjectPlaceholder")} placeholder={settings.subjectPlaceholder ?? fb("ContactFormSection.subjectPlaceholder")} value={form.subject} onChange={set("subject")} className={fieldCls} />
              )}
              <textarea required maxLength={5000} aria-label={settings.messagePlaceholder ?? fb("ContactFormSection.messagePlaceholder")} placeholder={settings.messagePlaceholder ?? fb("ContactFormSection.messagePlaceholder")} rows={5} value={form.message} onChange={set("message")} className={`${fieldCls} resize-none`} />
              {status === "error" && (
                <p className="text-sm text-red-400" role="alert" data-theme-field="errorMessage">{settings.errorMessage ?? fb("ContactFormSection.errorMessage")}</p>
              )}
              <button
                type="submit"
                disabled={status === "sending"}
                className="w-full py-4 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase disabled:opacity-60"
                {...btnP(settings, { backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", borderRadius: "var(--btn-radius, 999px)", ...btnS(settings) })}
              >
                <span data-theme-field="buttonLabel">{status === "sending" ? (settings.sendingLabel ?? fb("ContactFormSection.sendingLabel")) : (settings.buttonLabel ?? fb("ContactFormSection.buttonLabel"))}</span>
              </button>
            </form>
          )}
        </AnimationContainer>
      </div>
    </section>
  );
}


/** "What is it about?" choices: one per line in Studio, always ending in the Other choice (owner's rule, 26 November 2026). */
export function contactChoices(text: unknown, other: string): string[] {
  const list = String(text || "").split("\n").map((t) => t.trim()).filter(Boolean);
  if (!list.length) return [];
  return list.some((t) => t.toLowerCase() === other.trim().toLowerCase()) ? list : [...list, other];
}

/** Visit hours: one line each, "Days | Times". */
export function visitHourRows(text: unknown): { days: string; times: string }[] {
  return String(text || "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [days, ...rest] = line.split("|");
    return { days: days.trim(), times: rest.join("|").trim() };
  });
}

/** The form with labels over its fields, shared by the card and the beside-a-photo layouts. */
function ContactFields({ settings, form, set, status, submit, note = true, plain = false }: any) {
  // The photo layout's lines carry their label above them, so grey words inside would say it twice (the owner's own still show).
  const hint = (k: string) => settings[k] ?? (plain ? "" : fb(`ContactFormSection.${k}`));
  const label = (k: string) => settings[k] ?? fb(`ContactFormSection.${k}`);
  const choices = settings.showSubject ? contactChoices(settings.subjectChoices, label("otherChoice")) : [];
  return (
                <form className="mt-6 grid gap-5" onSubmit={submit}>
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set("website")} />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="fm-contact-field"><span data-theme-field="nameLabel">{label("nameLabel")}</span>
                      <input type="text" required maxLength={120} autoComplete="name" placeholder={hint("namePlaceholder")} value={form.name} onChange={set("name")} className="fm-contact-input" /></label>
                    <label className="fm-contact-field"><span data-theme-field="emailLabel">{label("emailLabel")}</span>
                      <input type="email" required maxLength={254} autoComplete="email" placeholder={hint("emailPlaceholder")} value={form.email} onChange={set("email")} className="fm-contact-input" /></label>
                  </div>
                  {settings.showPhone && (
                    <label className="fm-contact-field"><span data-theme-field="phoneLabel">{label("phoneLabel")}</span>
                      <input type="tel" maxLength={40} autoComplete="tel" placeholder={hint("phonePlaceholder")} value={form.phone} onChange={set("phone")} className="fm-contact-input" /></label>
                  )}
                  {settings.showSubject && (
                    <label className="fm-contact-field"><span data-theme-field="subjectLabel">{label("subjectLabel")}</span>
                      {choices.length ? (
                        <select value={form.subject || choices[0]} onChange={set("subject")} className="fm-contact-input">
                          {choices.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      ) : (
                        <input type="text" maxLength={200} placeholder={hint("subjectPlaceholder")} value={form.subject} onChange={set("subject")} className="fm-contact-input" />
                      )}
                    </label>
                  )}
                  <label className="fm-contact-field"><span data-theme-field="messageLabel">{label("messageLabel")}</span>
                    <textarea required maxLength={5000} rows={5} placeholder={hint("messagePlaceholder")} value={form.message} onChange={set("message")} className="fm-contact-input resize-none" /></label>
                  {status === "error" && <p className="fm-contact-error" role="alert" data-theme-field="errorMessage">{settings.errorMessage ?? fb("ContactFormSection.errorMessage")}</p>}
                  <div className="flex flex-wrap items-center gap-4">
                    <button type="submit" disabled={status === "sending"} className="fm-contact-send disabled:opacity-60" {...btnP(settings, { ...(settings.accentColor ? { backgroundColor: settings.accentColor } : {}), ...btnS(settings) })}>
                      <span data-theme-field="buttonLabel">{status === "sending" ? (settings.sendingLabel ?? fb("ContactFormSection.sendingLabel")) : (settings.buttonLabel ?? fb("ContactFormSection.buttonLabel"))}</span>
                    </button>
                    {note && settings.note && <p className="fm-contact-muted text-[13px]" data-theme-field="note">{settings.note}</p>}
                  </div>
                </form>
  );
}

/** "photo" (24 December 2026): the page's title, words and form on one half of the screen, a photo filling the other. */
function ContactBesidePhoto({ settings, form, set, status, submit }: any) {
  const Title = settings.pageTop === false ? "h2" : "h1";
  return (
    <section className="fm-half" data-inset={settings.photoInside === true ? "" : undefined} data-side={settings.photoSide === "left" ? "left" : undefined} data-fields={settings.fieldLook === "boxes" ? "boxes" : undefined} style={{ ...bgStyle(settings), ...(settings.fieldColor ? { "--field-bg": settings.fieldColor, "--field-ink": wantsLightText(settings.fieldColor) ? "#ffffff" : "#000000" } as any : {}) }}>
      <div className="fm-half-words" data-studio-spacing="" style={spacingStyle(settings)}>
        {settings.eyebrow && <p style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
        <Title className="fm-half-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ContactFormSection.title")}</Title>
        {settings.subtitle && <p className="fm-half-lead" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
        {status === "sent"
          ? <div className="fm-half-lead" role="status" data-theme-field="successMessage">{settings.successMessage ?? fb("ContactFormSection.successMessage")}</div>
          : <ContactFields settings={settings} form={form} set={set} status={status} submit={submit} note={false} plain />}
        {settings.note && <p className="fm-half-foot">{/^\S+@\S+\.\S+$/.test(settings.note) ? <a href={`mailto:${settings.note}`} data-theme-field="note">{settings.note}</a> : <span data-theme-field="note">{settings.note}</span>}</p>}
      </div>
      {settings.imageUrl && <div className="fm-half-photo"><StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" decoding="async" sizes="(min-width: 768px) 50vw, 100vw" alt={settings.imageAlt || ""} /></div>}
    </section>
  );
}

/** Contact form as a card with labels over the fields, and a Visit card beside it (Larder's Berry Market contact page). */
function ContactCard({ settings, enableAnimations, form, set, status, submit }: any) {
  const hours = visitHourRows(settings.visitHours);
  const visit = Boolean(settings.visitTitle || settings.visitAddress || hours.length);
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-10 md:py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`grid gap-6 items-start ${visit ? "lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]" : "max-w-3xl"}`}>
            <div className="fm-contact-card">
              {settings.eyebrow && <p className="fm-contact-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              <h2 className="fm-contact-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ContactFormSection.title")}</h2>
              {settings.subtitle && <p className="fm-contact-muted mt-2" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
              {status === "sent" ? (
                <div className="fm-contact-done" role="status" data-theme-field="successMessage">{settings.successMessage ?? fb("ContactFormSection.successMessage")}</div>
              ) : (
                <ContactFields settings={settings} form={form} set={set} status={status} submit={submit} />
              )}
            </div>
            {visit && (
              <aside className="fm-contact-card" aria-label={settings.visitTitle ?? fb("ContactFormSection.visitTitle")}>
                {settings.visitAddress && (
                  <div className="fm-contact-pin">
                    <span className="fm-contact-pin-dot" aria-hidden="true" />
                    <span className="fm-contact-pin-label" data-theme-field="visitAddress">{settings.visitAddress}</span>
                  </div>
                )}
                <h3 className="fm-contact-title mt-6 text-[28px]" style={hStyle(settings)} data-theme-field="visitTitle">{settings.visitTitle ?? fb("ContactFormSection.visitTitle")}</h3>
                {hours.length > 0 && (
                  <dl className="mt-4 grid gap-2 text-[14px]" data-theme-field="visitHours">
                    {hours.map((h, i) => (
                      <div key={i} className="flex justify-between gap-4"><dt className="fm-contact-muted">{h.days}</dt><dd className="text-right">{h.times}</dd></div>
                    ))}
                  </dl>
                )}
              </aside>
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// MAP
// ──────────────────────────────

/**
 * "Book a time" anywhere: the shop's bookable services, each with a button that opens the Book a time page on that
 * service. Shows nothing while the shop isn't taking bookings (Studio's preview shows sample services instead).
 */
/** The shop's booking answer for a section: asked once per visit, null while bookings are off (Studio's preview: samples). */
function useBookingInfo(): BookingInfo | null {
  const live = useBookingsLive();
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const wanted = live || isBookingPreview();
  useEffect(() => {
    if (!wanted) { setInfo(null); return; }
    let stale = false;
    const load = () => { bookingInfoOnce().then((next) => { if (!stale) setInfo(next); }).catch(() => {}); };
    load();
    if (!isBookingPreview()) return () => { stale = true; };
    // In the designer the shop's own services can arrive after the page has drawn.
    let sent = JSON.stringify(previewBookings());
    const stop = subscribePreview((message) => {
      const next = message.type === "STUDIO_PREVIEW_STATE" ? JSON.stringify(previewBookings(message)) : sent;
      if (next !== sent) { sent = next; load(); }
    });
    return () => { stale = true; stop(); };
  }, [wanted]);
  return wanted ? info : null;
}

/** The eyebrow, title and subtitle every booking section opens with. */
function BookingHeading({ settings, type, enableAnimations, className = "mb-10" }: { settings: any; type: string; enableAnimations?: boolean; className?: string }) {
  return (
    <AnimationContainer enabled={enableAnimations}>
      <div className={`${className} ${aClass(settings)}`}>
        {settings.eyebrow && <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/60 mb-4" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
        <h2 className="text-3xl md:text-4xl font-bold uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb(`${type}.title`)}</h2>
        {settings.subtitle && <p className="mt-3 text-white/60 leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
      </div>
    </AnimationContainer>
  );
}

/** A booking button in the shop's button look (Studio's button colour wins). */
const bookButtonStyle = (settings: any) => ({ backgroundColor: settings.accentColor || "var(--btn-bg, var(--accent))", color: "var(--btn-text, var(--on-accent))", borderRadius: "var(--btn-radius, 0px)", ...btnS(settings) });

/* The plain booking designs (23 December 2026, starters with real photographs): no boxes, no small capitals, sizes people
   can read. A price list in columns like the one on a salon's wall, classes as large photos, a team with real portraits. */

/** A plain booking section's heading, with an optional line under it. */
function PlainBookingHead({ settings, type }: { settings: any; type: string }) {
  return (
    <div className={`fm-bk-head ${aClass(settings)}`}>
      <h2 className="fm-bk-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb(`${type}.title`)}</h2>
      {settings.subtitle && <p className="fm-bk-sub" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
    </div>
  );
}

/** One service or one group alone keeps the width of a column, instead of a price at the far side of the page. */
const aloneStyle = (count: number, settings: any) => (count === 1 ? { maxWidth: 620, ...(settings.align === "left" ? {} : settings.align === "right" ? { marginLeft: "auto" } : { marginInline: "auto" }) } : {});

/** What a service costs, in the shop's words: "From $150", "$95" or Free. */
function ServicePrice({ service, info, currency }: { service: any; info: any; currency: string }) {
  const c = useSectionCopy();
  const shown = cardPrice(service, peopleFor(info, service.id));
  return <>{shown.minor > 0 ? (shown.from ? c("bookTimeFromPrice", { price: bookingMoney(shown.minor, currency) }) : bookingMoney(shown.minor, currency)) : c("bookTimeFree")}</>;
}

/** Price list, Columns design: each group in its own column, every line a link that starts a booking for it. */
function ServiceMenuColumns({ settings, services, info, currency, book }: any) {
  const c = useSectionCopy();
  const groups = groupServices(services as any[]);
  return (
    <section className="fm-bk fm-bk-menu" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className="fm-bk-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <PlainBookingHead settings={settings} type="ServiceMenuSection" />
        <div className="fm-bk-groups" style={{ "--fm-bk-cols": Math.min(4, groups.length), ...aloneStyle(groups.length, settings) } as any}>
          {groups.map(({ group, services: inGroup }) => (
            <div key={group || "-"} className="fm-bk-group">
              {(groups.length > 1 || group) && <h3 className="fm-bk-group-name" style={hStyle(settings)}>{group || c("bookTimeGroupOther")}</h3>}
              <ul className="fm-bk-lines">
                {inGroup.map((s: any) => (
                  <li key={s.id} data-service-id={s.id}>
                    <a className="fm-bk-line" href={siteHref(`/book?service=${encodeURIComponent(s.id)}`)}>
                      <span className="fm-bk-line-name" style={bStyle(settings)}>{s.name}</span>
                      <span className="fm-bk-line-price" translate="no" style={bStyle(settings)}><ServicePrice service={s} info={info} currency={currency} /></span>
                      {settings.showDescription !== false && s.description && <span className="fm-bk-line-note" style={bStyle(settings)}>{s.description}</span>}
                      {settings.showLength !== false && <span className="fm-bk-line-note" style={bStyle(settings)}>{lengthText(s.minutes)}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {settings.showBook !== false && <a href={siteHref("/book")} className="fm-bk-button" {...btnP(settings, bookButtonStyle(settings))} data-theme-field="buttonLabel">{book}</a>}
      </div>
    </section>
  );
}

/** Book a time, Photos design: one large photo per class with its name, price, length and places under it. */
function BookTimePhotos({ settings, services, info, currency, more }: any) {
  const c = useSectionCopy();
  const book = settings.buttonLabel ?? fb("BookTimeSection.buttonLabel");
  return (
    <section className={`fm-bk fm-bk-photos${services.some((s: any) => s.photo) ? "" : " fm-bk-plain"}`} style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className="fm-bk-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <PlainBookingHead settings={settings} type="BookTimeSection" />
        <ul className="fm-bk-cards" style={{ "--fm-bk-cols": services.length > 4 ? 3 : services.length, ...aloneStyle(services.length, settings) } as any}>
          {services.map((s: any) => (
            <li key={s.id} data-service-id={s.id}>
              <a className="fm-bk-card" href={siteHref(`/book?service=${encodeURIComponent(s.id)}`)}>
                {s.photo && <span className="fm-bk-photo"><img src={s.photo} alt="" loading="lazy" decoding="async" /></span>}
                <span className="fm-bk-card-top">
                  <span className="fm-bk-card-name" style={hStyle(settings)}>{s.name}</span>
                  {settings.showPrice !== false && <span className="fm-bk-card-price" translate="no" style={bStyle(settings)}><ServicePrice service={s} info={info} currency={currency} /></span>}
                </span>
                {settings.showLength !== false && <span className="fm-bk-card-facts" style={bStyle(settings)}>{lengthText(s.minutes)}{(s.places || 1) > 1 ? `, ${c("bookTimeClassSize", { count: s.places }).toLowerCase()}` : ""}</span>}
                {settings.showDescription !== false && s.description && <span className="fm-bk-card-note" style={bStyle(settings)}>{s.description}</span>}
                <span className="fm-bk-card-go" style={bStyle(settings)} data-theme-field="buttonLabel">{book}</span>
              </a>
            </li>
          ))}
        </ul>
        {more && settings.showAll !== false && <a href={siteHref("/book")} className="fm-bk-all" style={bStyle(settings)} data-theme-field="allLabel">{settings.allLabel ?? fb("BookTimeSection.allLabel")}</a>}
      </div>
    </section>
  );
}

/** Your team, Portraits design: a large photo of each person, then what they do and a link that books with them. */
function BookingTeamPortraits({ settings, people, words }: any) {
  const c = useSectionCopy();
  return (
    <section className="fm-bk fm-bk-team" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className="fm-bk-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <PlainBookingHead settings={settings} type="BookingTeamSection" />
        <ul className="fm-bk-cards" style={{ "--fm-bk-cols": Math.min(4, people.length), ...aloneStyle(people.length, settings) } as any}>
          {people.map((p: any) => (
            <li key={p.id} data-person-id={p.id}>
              <a className="fm-bk-card" href={siteHref(bookWithHref(p.id))}>
                <span className="fm-bk-photo">{p.photo ? <img src={p.photo} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true" className="fm-bk-initial" style={hStyle(settings)}>{p.name.trim().charAt(0).toUpperCase()}</span>}</span>
                <span className="fm-bk-card-name" style={hStyle(settings)}>{p.name}</span>
                {p.bio && <span className="fm-bk-card-note" style={bStyle(settings)}>{p.bio}</span>}
                {settings.showServices !== false && <span className="fm-bk-card-note" style={bStyle(settings)}>{p.services.length ? p.services.join(", ") : c("bookTimeTeamAll")}</span>}
                <span className="fm-bk-card-go" style={bStyle(settings)}>{personWords(words, p.name)}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function BookTimeSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const info = useBookingInfo();
  const services = sectionServices(info, settings.maxServices);
  if (!services.length) return <NoServicesYet settings={settings} />;

  const currency = info?.currency || "CAD";
  const textAlign = aClass(settings);
  // Three to a row; four make two rows of two, so the fourth never sits alone.
  const cols = services.length === 4 ? 2 : Math.min(3, services.length);
  const more = (info?.services?.length || 0) > services.length;
  if (settings.design === "photos") return <BookTimePhotos settings={settings} services={services} info={info} currency={currency} more={more} />;
  return (
    <section style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`mb-10 ${textAlign}`}>
            {settings.eyebrow && <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/60 mb-4" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h2 className="text-3xl md:text-4xl font-bold uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("BookTimeSection.title")}</h2>
            {settings.subtitle && <p className="mt-3 text-white/60 leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
          </div>
        </AnimationContainer>
        <style>{`.fm-booktime-grid{display:grid;gap:20px;grid-template-columns:1fr;}@media ${UP_TO.mobile}{.fm-booktime-grid{grid-template-columns:1fr !important;}}`}</style>
        <ul className="fm-booktime-grid list-none m-0 p-0" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {services.map((s) => (
            <li key={s.id} data-service-id={s.id} className="flex flex-col gap-3.5 p-6 border text-left transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none"
              style={{ borderRadius: "var(--rp-card-radius, 0px)", borderColor: "rgba(var(--border-rgb), 0.35)", backgroundColor: "var(--surface, transparent)" }}>
              {s.photo && (
                <div className="overflow-hidden" style={{ borderRadius: "var(--rp-card-radius, 0px)" }}>
                  <img src={s.photo} alt="" loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover transition-transform duration-500 hover:scale-[1.03] motion-reduce:transform-none" />
                </div>
              )}
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-xl font-bold leading-tight" style={{ color: "rgb(var(--fg-rgb))", ...hStyle(settings) }}>{s.name}</h3>
                {settings.showPrice !== false && (
                  <span className="shrink-0 text-sm font-bold tracking-[0.04em] whitespace-nowrap tabular-nums" translate="no" style={{ color: "rgb(var(--fg-rgb))", ...bStyle(settings) }}>
                    {(() => { const shown = cardPrice(s, peopleFor(info, s.id)); return shown.from && shown.minor > 0 ? c("bookTimeFromPrice", { price: bookingMoney(shown.minor, currency) }) : shown.minor > 0 ? bookingMoney(shown.minor, currency) : c("bookTimeFree"); })()}
                  </span>
                )}
              </div>
              {settings.showDescription !== false && s.description && <p className="text-sm leading-relaxed" style={{ color: "var(--muted, rgb(var(--fg-rgb)))", ...bStyle(settings) }}>{s.description}</p>}
              {settings.showLength !== false && (
                <div className="flex flex-wrap gap-2 text-[11px] tracking-[0.06em]" style={{ color: "rgb(var(--fg-rgb))", ...bStyle(settings) }}>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.4)", backgroundColor: "var(--bg-color, transparent)" }}>
                    <Clock size={12} aria-hidden="true" /> {lengthText(s.minutes)}
                  </span>
                  {s.location && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.4)", backgroundColor: "var(--bg-color, transparent)" }}>
                      <MapPin size={12} aria-hidden="true" /> {s.location}
                    </span>
                  )}
                  {(s.places || 1) > 1 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.4)", backgroundColor: "var(--bg-color, transparent)" }}>
                      <Users size={12} aria-hidden="true" /> {c("bookTimeClassSize", { count: s.places! })}
                    </span>
                  )}
                </div>
              )}
              <a href={siteHref(`/book?service=${encodeURIComponent(s.id)}`)} aria-label={`${settings.buttonLabel ?? fb("BookTimeSection.buttonLabel")}: ${s.name}`}
                className="mt-auto self-start inline-flex min-h-11 items-center px-6 py-3 text-[10px] tracking-[0.3em] font-bold uppercase transition-opacity hover:opacity-90"
                {...btnP(settings, { backgroundColor: settings.accentColor || "var(--btn-bg, var(--accent))", color: "var(--btn-text, var(--on-accent))", borderRadius: "var(--btn-radius, 0px)", ...btnS(settings) })}>
                {settings.buttonLabel ?? fb("BookTimeSection.buttonLabel")}
              </a>
            </li>
          ))}
        </ul>
        {more && settings.showAll !== false && (
          <p className={`mt-8 ${textAlign}`}>
            <a href={siteHref("/book")} className="underline underline-offset-4 text-white/80 text-sm" style={bStyle(settings)} data-theme-field="allLabel">{settings.allLabel ?? fb("BookTimeSection.allLabel")}</a>
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * Price list (Services plan phase 6): every service the shop takes bookings for as a menu, name and price on one line,
 * length and description under, each with a Book link. Nothing while bookings are off.
 */
export function ServiceMenuSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const info = useBookingInfo();
  const services = menuServices(info);
  if (!services.length) return <NoServicesYet settings={settings} />;
  const currency = info?.currency || "CAD";
  const book = settings.buttonLabel ?? fb("ServiceMenuSection.buttonLabel");
  if (settings.design === "columns") return <ServiceMenuColumns settings={settings} services={services} info={info} currency={currency} book={book} />;
  if (settings.design === "tabs") return <ServiceMenuTabs settings={settings} services={services} info={info} currency={currency} book={book} />;
  return (
    <section className="fm-svc-menu" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-3xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <BookingHeading settings={settings} type="ServiceMenuSection" enableAnimations={enableAnimations} />
        {groupServices(services).map(({ group, services: inGroup }, gi, all) => (
        <div key={group || "-"} className={gi ? "mt-10" : ""}>
        {(all.length > 1 || group) && <p className="fm-svc-menu-group mb-3 text-[11px] tracking-[0.2em] font-bold uppercase" style={{ color: "var(--muted, rgb(var(--fg-rgb)))", ...bStyle(settings) }}>{group || c("bookTimeGroupOther")}</p>}
        <ul className="list-none m-0 p-0 border-t" style={{ borderColor: "rgba(var(--border-rgb), 0.35)" }}>
          {inGroup.map((s) => { const shown = cardPrice(s, peopleFor(info, s.id)); return (
            <li key={s.id} data-service-id={s.id} className="grid items-start gap-x-6 gap-y-3 py-6 border-b text-left transition-colors" style={{ gridTemplateColumns: "minmax(0, 1fr) auto", borderColor: "rgba(var(--border-rgb), 0.35)" }}>
              <div className="min-w-0 flex items-start gap-4">
                {s.photo && (
                  <img src={s.photo} alt="" loading="lazy" decoding="async" className="hidden sm:block w-14 h-14 object-cover shrink-0 mt-0.5" style={{ borderRadius: "var(--rp-card-radius, 4px)" }} />
                )}
                <div className="min-w-0">
                  <h3 className="text-lg md:text-xl font-bold leading-snug" style={{ color: "rgb(var(--fg-rgb))", ...hStyle(settings) }}>{s.name}</h3>
                  {settings.showLength !== false && (
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] tracking-[0.06em]" style={{ color: "rgb(var(--fg-rgb))", ...bStyle(settings) }}>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.35)", backgroundColor: "var(--surface, transparent)" }}>
                        <Clock size={11} aria-hidden="true" /> {lengthText(s.minutes)}
                      </span>
                      {(s.places || 1) > 1 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.35)", backgroundColor: "var(--surface, transparent)" }}>
                          <Users size={11} aria-hidden="true" /> {c("bookTimeClassSize", { count: s.places! })}
                        </span>
                      )}
                    </div>
                  )}
                  {settings.showDescription !== false && s.description && <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted, rgb(var(--fg-rgb)))", ...bStyle(settings) }}>{s.description}</p>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-3 text-right">
                <span className="text-base font-bold whitespace-nowrap tabular-nums" translate="no" style={{ color: "rgb(var(--fg-rgb))", ...bStyle(settings) }}>
                  {shown.from && shown.minor > 0 ? c("bookTimeFromPrice", { price: bookingMoney(shown.minor, currency) }) : shown.minor > 0 ? bookingMoney(shown.minor, currency) : c("bookTimeFree")}
                  {shown.minor > 0 && !!s.taxMinor && <small className="block text-[11px] font-normal" style={{ color: "var(--muted, rgb(var(--fg-rgb)))" }}>{c("bookTimePlusTax")}</small>}
                </span>
                {settings.showBook !== false && (
                  <a href={siteHref(`/book?service=${encodeURIComponent(s.id)}`)} aria-label={`${book}: ${s.name}`}
                    className="inline-flex min-h-11 items-center px-5 py-2 text-[10px] tracking-[0.3em] font-bold uppercase transition-opacity hover:opacity-90" {...btnP(settings, bookButtonStyle(settings))} data-theme-field="buttonLabel">
                    {book}
                  </a>
                )}
              </div>
            </li>
          ); })}
        </ul>
        </div>
        ))}
      </div>
    </section>
  );
}

/**
 * The price list as tabs (2 December 2026, Salon option C): the heading, a line and a photo on the left; one tab per
 * group on the right, each service a rounded card with its length, price and an outlined Book button. On phones the
 * tabs come first and the services become photo cards two to a row.
 */
function ServiceMenuTabs({ settings, services, info, currency, book }: any) {
  const c = useSectionCopy();
  const groups = groupServices(services as any[]);
  const [pick, setPick] = useState(0);
  const tabsId = useId();
  const active = groups[Math.min(pick, groups.length - 1)];
  const price = (s: any) => { const shown = cardPrice(s, peopleFor(info, s.id)); return shown.from && shown.minor > 0 ? c("bookTimeFromPrice", { price: bookingMoney(shown.minor, currency) }) : shown.minor > 0 ? bookingMoney(shown.minor, currency) : c("bookTimeFree"); };
  return (
    <section className="fm-svc-tabs" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className="fm-svc-tabs-in" data-studio-spacing="" style={spacingStyle(settings)}>
        <div className="fm-svc-tabs-side">
          {settings.eyebrow && <p className="fm-svc-tabs-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          <h2 className="fm-svc-tabs-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("ServiceMenuSection.title")}</h2>
          {settings.subtitle && <p className="fm-svc-tabs-sub" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
          {settings.imageUrl && <img className="fm-svc-tabs-photo" src={settings.imageUrl} alt={settings.imageAlt || ""} loading="lazy" decoding="async" />}
        </div>
        <div className="fm-svc-tabs-main">
          {groups.length > 1 && (
            <div className="fm-svc-tabs-bar" role="tablist" aria-label={settings.title ?? fb("ServiceMenuSection.title")}>
              {groups.map((g, i) => (
                <button key={g.group || "-"} type="button" role="tab" id={`${tabsId}-t${i}`} aria-controls={`${tabsId}-p`} aria-selected={g === active}
                  className={`fm-svc-tab${g === active ? " is-on" : ""}`} style={bStyle(settings)} onClick={() => setPick(i)}>
                  {g.group || c("bookTimeGroupOther")}
                </button>
              ))}
            </div>
          )}
          <ul className="fm-svc-tabs-list" id={`${tabsId}-p`} role={groups.length > 1 ? "tabpanel" : undefined} aria-labelledby={groups.length > 1 ? `${tabsId}-t${groups.indexOf(active)}` : undefined}>
            {active.services.map((s: any) => (
              <li key={s.id} data-service-id={s.id} className="fm-svc-card">
                <a className="fm-svc-card-link" href={siteHref(`/book?service=${encodeURIComponent(s.id)}`)} aria-label={`${book}: ${s.name}`}>
                  {s.photo && <img className="fm-svc-card-photo" src={s.photo} alt="" loading="lazy" decoding="async" />}
                  <span className="fm-svc-card-words">
                    <span className="fm-svc-card-name" style={hStyle(settings)}>{s.name}</span>
                    {settings.showDescription !== false && s.description && <span className="fm-svc-card-desc" style={bStyle(settings)}>{s.description}</span>}
                    <span className="fm-svc-card-meta" translate="no" style={bStyle(settings)}>{settings.showLength !== false && <>{lengthText(s.minutes)} · </>}{price(s)}</span>
                  </span>
                  {settings.showLength !== false && <span className="fm-svc-card-length" style={bStyle(settings)}>{lengthText(s.minutes)}</span>}
                  <span className="fm-svc-card-price" translate="no" style={bStyle(settings)}>{price(s)}</span>
                  {settings.showBook !== false && <span className="fm-svc-card-book" style={bStyle(settings)} data-theme-field="buttonLabel">{book}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/**
 * Your team: the people clients can book, each with what they do and a "Book with …" button that opens the Book a time
 * page with them picked. Nothing while bookings are off or the shop lists nobody.
 */
export function BookingTeamSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const people = teamRows(useBookingInfo());
  if (!people.length) return <NoServicesYet settings={settings} people />;
  const words = settings.buttonLabel ?? fb("BookingTeamSection.buttonLabel");
  if (settings.design === "portraits") return <BookingTeamPortraits settings={settings} people={people} words={words} />;
  const cols = Math.min(3, people.length);
  return (
    <section className="fm-svc-team" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <BookingHeading settings={settings} type="BookingTeamSection" enableAnimations={enableAnimations} />
        <style>{`.fm-team-grid{display:grid;gap:20px;}@media ${UP_TO.mobile}{.fm-team-grid{grid-template-columns:1fr !important;}}`}</style>
        <ul className="fm-team-grid list-none m-0 p-0" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {people.map((p) => {
            const label = personWords(words, p.name);
            return (
              <li key={p.id} data-person-id={p.id} className="flex flex-col items-start gap-4 p-6 border text-left" style={{ borderRadius: "var(--rp-card-radius, 0px)", borderColor: "rgba(var(--border-rgb), 0.35)", backgroundColor: "var(--surface, transparent)" }}>
                {p.photo ? (
                  <img src={p.photo} alt="" loading="lazy" decoding="async" className="w-20 h-20 object-cover border" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.35)" }} />
                ) : (
                  <span aria-hidden="true" className="grid place-items-center w-14 h-14 border text-xl font-bold" style={{ borderRadius: "9999px", borderColor: "rgba(var(--border-rgb), 0.35)", backgroundColor: "var(--bg-color, transparent)", color: "rgb(var(--fg-rgb))", ...hStyle(settings) }}>
                    {p.name.trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <h3 className="text-xl font-bold leading-tight" style={{ color: "rgb(var(--fg-rgb))", ...hStyle(settings) }}>{p.name}</h3>
                  {p.bio && <p className="mt-2 text-sm leading-relaxed" style={{ color: "rgb(var(--fg-rgb))", opacity: 0.88, ...bStyle(settings) }}>{p.bio}</p>}
                  {settings.showServices !== false && (
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted, rgb(var(--fg-rgb)))", ...bStyle(settings) }}>{p.services.length ? p.services.join(" · ") : c("bookTimeTeamAll")}</p>
                  )}
                </div>
                <a href={siteHref(bookWithHref(p.id))} className="mt-auto inline-flex min-h-11 items-center px-6 py-3 text-[10px] tracking-[0.3em] font-bold uppercase" {...btnP(settings, bookButtonStyle(settings))}>
                  {label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * Big Book button: one band with a large heading, a line and the Book button, with the shop's cancel rule under it.
 * Nothing while bookings are off.
 */
export function BookCallSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const info = useBookingInfo();
  if (!menuServices(info).length) return null;
  const hours = info?.cancelHours || 0;
  const align = aClass(settings);
  const justify = settings.align === "left" ? "justify-start" : settings.align === "right" ? "justify-end" : "justify-center";
  return (
    <section className="fm-svc-call" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-24 px-6 mx-auto ${mw(settings, "max-w-4xl")} ${align}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.eyebrow && <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/60 mb-5" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          <h2 className="text-4xl md:text-6xl font-bold uppercase text-white leading-[1.05]" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("BookCallSection.title")}</h2>
          {settings.subtitle && <p className="mt-5 text-lg text-white/60 leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
          <div className={`mt-10 flex ${justify}`}>
            <a href={siteHref("/book")} className={settings.design === "plain" ? "fm-bk-button" : "inline-flex min-h-14 items-center px-10 py-5 text-xs tracking-[0.3em] font-bold uppercase"} {...btnP(settings, bookButtonStyle(settings))} data-theme-field="buttonLabel">
              {settings.buttonLabel ?? fb("BookCallSection.buttonLabel")}
            </a>
          </div>
          {settings.showCancelRule !== false && hours > 0 && (
            <p className="mt-5 text-sm text-white/60" style={bStyle(settings)}>{c("bookTimeCancelRule", { hours })}</p>
          )}
        </AnimationContainer>
      </div>
    </section>
  );
}

/**
 * Hours & where to find us: the week's opening hours from Bookings › Hours & rules (today marked), the address with a
 * directions link and a map, and a "Good to know" box with the cancel rule and the owner's own note.
 * Nothing while bookings are off.
 */
export function BookingHoursSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const info = useBookingInfo();
  const rows = hoursRows(info?.hours, info?.today);
  if (!info?.on || !rows.length) return null;
  const address = String(settings.address || "").trim();
  const hours = info.cancelHours || 0;
  const rule = settings.showCancelRule !== false && hours > 0;
  const note = String(settings.note || "").trim();
  return (
    <section className={`fm-svc-hours${settings.design === "plain" ? " fm-bk-hours" : ""}`} style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <BookingHeading settings={settings} type="BookingHoursSection" enableAnimations={enableAnimations} />
        <div className="grid gap-10 md:grid-cols-2 text-left">
          <dl className="m-0 border-t border-white/15">
            {rows.map((r) => (
              <div key={r.weekday} className="flex items-baseline justify-between gap-6 py-3 border-b border-white/15" data-today={r.today || undefined}>
                <dt className={`text-sm ${r.today ? "font-bold text-white" : "text-white/80"}`} style={bStyle(settings)}>
                  {r.day}
                  {r.today && <span className="ml-2 text-[10px] tracking-[0.2em] uppercase text-white/60">{c("bookTimeHoursToday")}</span>}
                </dt>
                <dd className={`m-0 text-sm text-right ${r.today ? "font-bold text-white" : "text-white/80"}`} style={bStyle(settings)} translate="no">
                  {r.windows.length ? r.windows.map((w) => <span key={w} className="block">{w}</span>) : <span className="text-white/60">{c("bookTimeHoursClosed")}</span>}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-6">
            {address && (
              <div>
                <p className="flex items-start gap-2 text-base text-white" style={bStyle(settings)}>
                  <MapPin size={16} aria-hidden="true" className="mt-1 shrink-0" />
                  <span data-theme-field="address">{address}</span>
                </p>
                <a href={directionsUrl(address)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 underline underline-offset-4 text-sm text-white/80" style={bStyle(settings)} data-theme-field="directionsLabel">
                  <Navigation size={14} aria-hidden="true" /> {settings.directionsLabel ?? fb("BookingHoursSection.directionsLabel")}
                </a>
              </div>
            )}
            {address && settings.showMap !== false && (
              <div className="aspect-[4/3] w-full overflow-hidden border border-white/15" style={{ borderRadius: "var(--rp-card-radius, 0px)" }}>
                <iframe title={address} src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`} className="w-full h-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            )}
            {(rule || note) && (
              <div className="p-5 border border-white/15 bg-white/[0.03]" style={{ borderRadius: "var(--rp-card-radius, 0px)" }}>
                <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-white/60 mb-3" style={bStyle(settings)} data-theme-field="goodToKnow">{settings.goodToKnow ?? fb("BookingHoursSection.goodToKnow")}</p>
                {rule && <p className="text-sm text-white/80 leading-relaxed" style={bStyle(settings)}>{c("bookTimeCancelRule", { hours })}</p>}
                {note && <p className="mt-2 text-sm text-white/80 leading-relaxed whitespace-pre-line" style={bStyle(settings)} data-theme-field="note">{note}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** A review's date as the shopper reads it ("10 Nov 2026"); blank when it can't be read. */
function reviewDate(day: string): string {
  const at = Date.parse(`${day}T12:00:00Z`);
  return Number.isFinite(at) ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

/**
 * Client reviews: approved reviews of visits (Bookings › Hours & rules › Show reviews on your website), newest first.
 * Nothing while bookings are off or there is no approved review yet (Studio's preview shows samples).
 */
export function ClientReviewsSection({ settings, enableAnimations }: any) {
  const c = useSectionCopy();
  const info = useBookingInfo();
  const max = Math.min(12, Math.max(1, Number(settings.maxReviews) || 6));
  const reviews = (info?.reviews || []).slice(0, max);
  if (!info?.on || !reviews.length) return null;
  return (
    <section className="fm-svc-reviews" style={{ background: settings.backgroundColor || "transparent", ...bgStyle(settings) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <BookingHeading settings={settings} type="ClientReviewsSection" enableAnimations={enableAnimations} />
        <ul className="m-0 p-0 list-none grid gap-6 md:grid-cols-2 lg:grid-cols-3 text-left">
          {reviews.map((r, i) => (
            <li key={`${r.authorName}-${r.date}-${i}`} className="flex flex-col gap-3 p-6 border border-white/15" style={{ borderRadius: "var(--rp-card-radius, 0px)" }}>
              <p className="m-0 text-lg tracking-[0.15em]" style={{ color: settings.accentColor || "var(--accent)" }} role="img" aria-label={c("bookTimeReviewStar", { count: r.rating })}>
                {"★".repeat(r.rating)}<span className="text-white/25">{"★".repeat(Math.max(0, 5 - r.rating))}</span>
              </p>
              <p className="m-0 text-sm text-white/80 leading-relaxed whitespace-pre-line" style={bStyle(settings)}>{r.body}</p>
              <p className="m-0 mt-auto text-xs text-white/60" style={bStyle(settings)}>
                <span className="font-bold text-white">{r.authorName}</span>
                {settings.showService !== false && r.serviceName && <span> · {r.serviceName}</span>}
                {settings.showDate !== false && reviewDate(r.date) && <span> · {reviewDate(r.date)}</span>}
              </p>
              {settings.showReply !== false && r.reply && (
                <div className="pl-3 border-l-2 border-white/15">
                  <p className="m-0 text-[10px] font-bold tracking-[0.3em] uppercase text-white/60" style={bStyle(settings)} data-theme-field="replyLabel">{settings.replyLabel ?? fb("ClientReviewsSection.replyLabel")}</p>
                  <p className="m-0 mt-1 text-sm text-white/80 leading-relaxed whitespace-pre-line" style={bStyle(settings)}>{r.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function MapSection({ settings, enableAnimations }: any) {
  const query = settings.address ?? fb("MapSection.address");
  if (settings.design === "card") {
    const line = [settings.address, settings.subtitle].filter(Boolean).join(" \u00b7 ");
    return (
      <section style={bgStyle(settings)}>
        <div className={`py-10 md:py-14 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <AnimationContainer enabled={enableAnimations}>
            <div className="fm-visit-band">
              <div>
                <h2 className="fm-contact-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("MapSection.title")}</h2>
                {line && <p className="fm-contact-muted mt-2 text-[14px]" style={bStyle(settings)} data-theme-field="subtitle">{line}</p>}
              </div>
              <a className="fm-contact-send" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer" {...btnP(settings)} data-theme-field="buttonText">
                {settings.buttonText ?? fb("MapSection.buttonText")}
              </a>
            </div>
          </AnimationContainer>
        </div>
      </section>
    );
  }
  const src = `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-12 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className="text-center mb-8">
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
              {settings.address && (
                <p className="text-white/60 mt-2 flex items-center justify-center gap-2 text-sm" style={bStyle(settings)}>
                  <MapPin size={14} />
                  <span data-theme-field="address">{settings.address}</span>
                </p>
              )}
            </div>
          )}
          {!settings.title && settings.address && (
            <div className="text-center mb-8">
              <p className="text-white/60 flex items-center justify-center gap-2 text-sm">
                <MapPin size={14} />
                <span data-theme-field="address">{settings.address}</span>
              </p>
            </div>
          )}
          <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <iframe src={src} title={settings.title ?? fb("MapSection.title")} loading="lazy" className="w-full h-full border-0" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// ROW (multi-column layout where each column holds any block kind)
// ──────────────────────────────

function RowBlock({ block, blockIndex = 0, accentFallback, settings }: any) {
  const sc = useSectionCopy();
  const kind = block.kind || "text";

  if (kind === "image") {
    return (
      <div {...blockEditAttrs(block, blockIndex)} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
        {block.imageUrl ? (
          <ResponsiveImage src={block.imageUrl} media={block[mediaKey("imageUrl")]} phone={phonePhoto(block, "imageUrl")} sizes="(min-width: 768px) 50vw, 100vw" alt={block.title || ""} loading="lazy" decoding="async" className="w-full h-auto object-cover" />
        ) : (
          <div className="aspect-video w-full flex items-center justify-center text-white/20 text-xs uppercase tracking-widest">{sc("sectionNoImage")}</div>
        )}
      </div>
    );
  }

  if (kind === "button") {
    const buttonStyle = {
      backgroundColor: block.accentColor || accentFallback || "var(--btn-bg, #e8402a)",
      color: "var(--btn-text, #100f0d)",
      ...(settings ? btnS(settings) : {}),
    };
    if (Array.isArray(block.buttons) && block.buttons.length > 0) {
      return (
        <div {...blockEditAttrs(block, blockIndex)} className="flex flex-wrap items-center justify-center gap-3">
          {block.buttons.map((btn: any, btnIdx: number) => (
            <a
              key={btnIdx}
              href={siteHref(btn.url)}
              className="inline-block px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
              style={buttonStyle}
            >
              {btn.text || fb("RowSection.btn.text")}
            </a>
          ))}
        </div>
      );
    }
    return (
      <div {...blockEditAttrs(block, blockIndex)} className="flex justify-center">
        <a
          href={siteHref(block.buttonUrl)}
          className="inline-block px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
          style={buttonStyle}
        >
          {block.buttonText || fb("RowSection.block.buttonText")}
        </a>
      </div>
    );
  }

  if (kind === "video") {
    const url = block.videoUrl || "";
    const ytId = youtubeIdOf(url);
    const vimeoId = ytId ? undefined : vimeoIdOf(url);
    const embed = ytId ? `https://www.youtube.com/embed/${ytId}?rel=0` : vimeoId ? `https://player.vimeo.com/video/${vimeoId}` : "";
    return (
      <div {...blockEditAttrs(block, blockIndex)} className="aspect-video w-full overflow-hidden rounded-2xl fm-surface border border-white/10">
        {embed ? (
          <iframe src={embed} title={block.title || fb("RowSection.block.title")} allow="autoplay; fullscreen" allowFullScreen className="w-full h-full" />
        ) : url && !isVideoPageHost(url) ? (
          <video src={url} controls className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/20 text-xs uppercase tracking-widest">{sc("sectionNoVideo")}</div>
        )}
      </div>
    );
  }

  // text (default)
  return (
    <div {...blockEditAttrs(block, blockIndex)} className="space-y-4">
      {block.title && <h3 className="text-2xl font-bold tracking-tight text-white" style={settings ? hStyle(settings) : {}}>{block.title}</h3>}
      {block.body && <p className="text-white/60 leading-relaxed text-sm" style={settings ? bStyle(settings) : {}}>{block.body}</p>}
      {block.buttonText && (
        <a
          href={siteHref(block.buttonUrl)}
          className="inline-block text-[10px] font-bold tracking-[0.25em] uppercase underline underline-offset-4"
          style={{ color: block.accentColor || accentFallback || undefined }}
        >
          {block.buttonText}
        </a>
      )}
    </div>
  );
}

export function RowSection({ settings, enableAnimations }: any) {
  const blocks = visibleBlocks(settings.items || settings.blocks || []);
  const template =
    ({
      "50-50": "1fr 1fr",
      "33-67": "1fr 2fr",
      "67-33": "2fr 1fr",
      thirds: "1fr 1fr 1fr",
      quarters: "1fr 1fr 1fr 1fr",
    } as Record<string, string>)[settings.layout || "50-50"] || "1fr 1fr";
  const alignItems = settings.verticalAlign === "top" ? "start" : settings.verticalAlign === "bottom" ? "end" : "center";
  const gap = Math.max(8, Math.min(120, settings.gap ?? 48));

  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.title && (
            <h2 className="text-3xl font-bold tracking-tight uppercase text-white mb-12 text-center" style={hStyle(settings)} data-theme-field="title">
              {settings.title}
            </h2>
          )}
          <div
            className="grid grid-cols-1 md:[grid-template-columns:var(--row-template)]"
            data-studio-gap="gap" style={{ ["--row-template" as any]: template, gap, alignItems }}
          >
            {sampleInPreview(blocks, [{ kind: "text", title: "Add columns", body: "Use the Row section to combine text, images, buttons and video side by side." }]).map(
              (block: any, idx: number) => (
                <RowBlock key={idx} block={block} blockIndex={idx} accentFallback={settings.accentColor} settings={settings} />
              ),
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// ──────────────────────────────
// IMAGE GALLERY
// ──────────────────────────────

// Portfolio (Commission's Walnut Portfolio, 2 December 2026): the title on the left and round filter buttons on the
// right (All, then each picture's group in order), pictures in rounded frames with a caption in the heading font's
// italics and a small line (place · year) beside it. Two columns on phones. CSS `.fm-folio*`.
function GalleryPortfolio({ settings, items, cols }: any) {
  const groups: string[] = [];
  items.forEach((item: any) => { const g = String(item.group || "").trim(); if (g && !groups.includes(g)) groups.push(g); });
  const [chosen, setChosen] = useState("");
  const shown = chosen ? items.filter((item: any) => String(item.group || "").trim() === chosen) : items;
  const filters = settings.showFilters !== false && groups.length > 1;
  return (
    <section className="fm-folio" style={bgStyle(settings)}>
      <div className={`fm-folio-in mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <div className="fm-folio-head">
          {settings.title && <h2 className="fm-folio-title" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          {filters && (
            <div className="fm-folio-chips" role="group" aria-label={settings.title || undefined}>
              {["", ...groups].map((g) => (
                <button key={g || "all"} type="button" className="fm-folio-chip" aria-pressed={chosen === g} onClick={() => setChosen(g)}>{g || settings.allLabel || fb("GallerySection.allLabel")}</button>
              ))}
            </div>
          )}
        </div>
        {settings.subtitle && <p className="fm-folio-sub" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
        <ul className="fm-folio-grid" style={{ "--fm-folio-cols": cols } as any}>
          {shown.map((item: any, idx: number) => {
            const linked = !!String(item.linkUrl || "").trim();
            const Frame: any = linked ? "a" : "div";
            return (
              <li key={item.id || `${item.imageUrl}-${idx}`} {...blockEditAttrs(item, items.indexOf(item))} className="fm-folio-item">
                <Frame {...(linked ? { href: siteHref(item.linkUrl) } : {})} className="fm-folio-photo">
                  {item.imageUrl && <StyledImage src={item.imageUrl} alt={item.alt || ""} settings={item} fieldKey="imageUrl" sizes="(min-width: 768px) 33vw, 50vw" loading="lazy" decoding="async" />}
                </Frame>
                {(item.caption || item.meta) && (
                  <div className="fm-folio-cap">
                    {item.caption && <p className="fm-folio-name">{item.caption}</p>}
                    {item.meta && <p className="fm-folio-meta">{item.meta}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function GallerySection({ settings, enableAnimations }: any) {
  const sc = useSectionCopy();
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = Math.max(2, Math.min(6, settings.columns ?? 3));
  const textAlign = aClass(settings);
  if (settings.design === "portfolio") return <GalleryPortfolio settings={settings} items={items} cols={cols} />;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.title || settings.subtitle) && (
            <div className={`mb-8 ${textAlign}`}>
              {settings.title && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>
              )}
              {settings.subtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>
              )}
            </div>
          )}
        </AnimationContainer>
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item: any, idx: number) => {
            // A tile is a link only when it has one (never the raw image file); only outside sites open a new tab.
            const linked = !!String(item.linkUrl || "").trim();
            const external = linked && /^https?:\/\//i.test(item.linkUrl);
            const Tile: any = linked ? "a" : "div";
            return (
            <Tile
              key={idx}
              {...blockEditAttrs(item, idx)}
              {...(linked ? { href: siteHref(item.linkUrl), ...(external ? { target: "_blank", rel: "noreferrer" } : {}) } : {})}
              data-photo-frame=""
              className="block aspect-square overflow-hidden rounded-xl bg-white/5"
            >
              {item.imageUrl && (
                <StyledImage
                  src={item.imageUrl}
                  alt={item.alt || (linked ? sc("sectionGalleryImageAlt", { n: idx + 1 }) : "")}
                  settings={item}
                  fieldKey="imageUrl"
                  sizes="(min-width: 768px) 25vw, 50vw"
                  loading="lazy"
                  decoding="async"
                  imgClassName="transition-transform duration-500 hover:scale-105"
                />
              )}
            </Tile>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// VIDEO HERO
// ──────────────────────────────

export function VideoHeroSection({ settings, onCtaClick }: any) {
  const url = settings.videoUrl || "";
  // Background embeds need autoplay + mute + loop + no chrome.
  let bgEmbed = "";
  const ytId = youtubeIdOf(url);
  if (ytId) {
    const id = ytId;
    bgEmbed = `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&controls=0&playlist=${id}&rel=0&playsinline=1`;
  } else {
    const id = vimeoIdOf(url);
    if (id) bgEmbed = `https://player.vimeo.com/video/${id}?background=1&autoplay=1&loop=1&muted=1`;
  }
  const isFile = !!url && !bgEmbed && !isVideoPageHost(url);

  const overlay = Math.max(0, Math.min(90, settings.overlayOpacity ?? 40)) / 100;
  const align = settings.textAlign === "left" ? "items-start text-left" : settings.textAlign === "right" ? "items-end text-right" : "items-center text-center";

  const media = (
    <>
      {bgEmbed ? (
        <iframe
          src={bgEmbed}
          title={settings.headline ?? fb("VideoHeroSection.headline")}
          allow="autoplay; fullscreen; picture-in-picture"
          className="absolute inset-0 w-full h-full pointer-events-none object-cover"
          style={{ border: 0 }}
        />
      ) : isFile ? (
        <video src={url} autoPlay muted loop playsInline poster={settings.posterUrl} className="absolute inset-0 w-full h-full object-cover" />
      ) : settings.posterUrl ? (
        <div className="absolute inset-0"><StyledImage src={settings.posterUrl} settings={settings} fieldKey="posterUrl" loading="eager" decoding="async" fetchPriority="high" sizes="100vw" alt={settings.imageAlt || ""} /></div>
      ) : null}
    </>
  );
  if (settings.wordsLook === "photo") return (
    <LitOpening settings={settings} words={settings} names={{ eyebrow: "eyebrow", title: "headline", body: "subheadline", link: "ctaLink" }} shade={overlay + 0.25} media={media} go={onCtaClick} />
  );

  return (
    <section
      className="relative w-full overflow-hidden flex flex-col justify-center"
      style={{ minHeight: settings.minHeight || "80vh", ...bgStyle(settings) }}
    >
      {media}
      <div className="absolute inset-0 bg-black" style={{ opacity: overlay }} />
      <div className={`relative z-10 w-full mx-auto px-6 flex flex-col ${align} ${mw(settings, "max-w-5xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        {settings.headline && (
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="headline">{settings.headline}</h2>
        )}
        {settings.subheadline && (
          <p className="mt-4 text-white/70 text-base md:text-lg leading-relaxed max-w-2xl" style={bStyle(settings)} data-theme-field="subheadline">{settings.subheadline}</p>
        )}
        {settings.ctaText && (
          <a
            href={siteHref(settings.ctaLink) ?? (onCtaClick ? "#" : undefined)}
            onClick={(e) => { if (onCtaClick && !settings.ctaLink) { e.preventDefault(); onCtaClick(); } }}
            className="mt-8 inline-block px-8 py-3 text-[11px] font-bold tracking-[0.25em] uppercase bg-white text-black rounded-full transition-transform hover:scale-105"
            {...btnP(settings)}
          >
            <span data-theme-field="ctaText">{settings.ctaText}</span>
          </a>
        )}
      </div>
    </section>
  );
}

// ──────────────────────────────
// STATS COUNTER
// ──────────────────────────────

/** Animated count-up for a stat value. Falls back to the raw string when the
 *  value has no parseable number, or when animations are off / reduced-motion. */
function StatNumber({ value, prefix, suffix, animate }: { value: string; prefix?: string; suffix?: string; animate?: boolean }) {
  const raw = String(value ?? "");
  const match = raw.match(/[\d.,]+/);
  const target = match ? parseFloat(match[0].replace(/,/g, "")) : NaN;
  const grouped = !!match && match[0].includes(",");
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const canAnimate = animate && !reduce && match && Number.isFinite(target);
  const [display, setDisplay] = useState<string>(canAnimate ? "" : raw);

  useEffect(() => {
    if (!canAnimate) { setDisplay(raw); return; }
    let frame = 0;
    const duration = 1400;
    const start = performance.now();
    const fmt = (n: number) => {
      const rounded = Math.round(n);
      const str = grouped ? rounded.toLocaleString() : String(rounded);
      return raw.replace(match![0], str);
    };
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(fmt(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [raw, canAnimate, target, grouped]);

  return (
    <span>
      {prefix}{display || raw}{suffix}
    </span>
  );
}

export function StatsCounterSection({ settings, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = Math.max(1, Math.min(4, items.length || 1));
  const bg = settings.backgroundColor && settings.backgroundColor !== "transparent" ? settings.backgroundColor : undefined;
  return (
    <section style={{ ...bgStyle(settings), ...(bg && { backgroundColor: bg }) }}>
      <div className={`py-20 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.sectionTitle && (
            <h2 className="text-3xl font-bold tracking-tight uppercase text-white text-center mb-12" style={hStyle(settings)} data-theme-field="sectionTitle">{settings.sectionTitle}</h2>
          )}
        </AnimationContainer>
        <div className="grid gap-8" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item: any, idx: number) => (
            <div key={idx} {...blockEditAttrs(item, idx)} className="text-center">
              <div className="text-4xl md:text-5xl font-bold text-white tracking-tight">
                <StatNumber value={item.value} prefix={item.prefix} suffix={item.suffix} animate={enableAnimations} />
              </div>
              {item.label && <p className="mt-3 text-sm font-semibold tracking-wide uppercase text-white/80">{item.label}</p>}
              {item.description && <p className="mt-1 text-xs text-white/50">{item.description}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// PRICING TABLE
// ──────────────────────────────

export function PricingTableSection({ settings, onCtaClick, enableAnimations }: any) {
  const items = visibleBlocks(settings.items || settings.blocks || []);
  const cols = Math.max(1, Math.min(4, items.length || 1));
  const highlightName = settings.highlightPlan;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.sectionTitle || settings.sectionSubtitle) && (
            <div className="text-center mb-12">
              {settings.sectionTitle && (
                <h2 className="text-3xl font-bold tracking-tight uppercase text-white" style={hStyle(settings)} data-theme-field="sectionTitle">{settings.sectionTitle}</h2>
              )}
              {settings.sectionSubtitle && (
                <p className="mt-3 text-white/60 text-sm leading-relaxed" style={bStyle(settings)} data-theme-field="sectionSubtitle">{settings.sectionSubtitle}</p>
              )}
            </div>
          )}
        </AnimationContainer>
        <div className="grid gap-6 items-stretch" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item: any, idx: number) => {
            const highlighted = item.isHighlighted === true || item.isHighlighted === "true" || (highlightName && item.planName === highlightName);
            const features = Array.isArray(item.features)
              ? item.features.map((f: string) => String(f || "").trim()).filter(Boolean)
              : String(item.features || "").split("\n").map((f: string) => f.trim()).filter(Boolean);
            return (
              <div
                key={idx}
                {...blockEditAttrs(item, idx)}
                className={`flex flex-col rounded-2xl p-8 border ${highlighted ? "border-white/40 bg-white/[0.07] shadow-2xl md:scale-[1.03]" : "border-white/10 bg-white/[0.03]"}`}
              >
                {highlighted && (
                  <span className="self-start mb-4 px-3 py-1 text-[9px] font-bold tracking-[0.2em] uppercase rounded-full bg-white text-black">{settings.highlightLabel ?? fb("PricingTableSection.highlightLabel")}</span>
                )}
                {item.planName && <h3 className="text-lg font-bold tracking-wide uppercase text-white">{item.planName}</h3>}
                <div className="mt-3 flex items-baseline gap-1">
                  {item.price && <span className="text-4xl font-bold text-white">{item.price}</span>}
                  {item.period && <span className="text-sm text-white/50">{item.period}</span>}
                </div>
                {item.description && <p className="mt-3 text-sm text-white/60 leading-relaxed">{item.description}</p>}
                {features.length > 0 && (
                  <ul className="mt-6 space-y-2 text-sm text-white/70 flex-1">
                    {features.map((f: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1 text-white/40">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {item.ctaText && (
                  <a
                    href={siteHref(item.ctaLink) ?? (onCtaClick ? "#" : undefined)}
                    onClick={(e) => { if (onCtaClick && (!item.ctaLink || item.ctaLink === "/")) { e.preventDefault(); onCtaClick(); } }}
                    className={`mt-8 inline-block text-center px-6 py-3 text-[11px] font-bold tracking-[0.2em] uppercase rounded-full transition-transform hover:scale-105 ${highlighted ? "bg-white text-black" : "bg-white/10 text-white border border-white/20"}`}
                    {...btnP(settings)}
                  >
                    {item.ctaText}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** The custom page (title + body) currently being viewed; provided by PageView. */
// The page being shown, plus the site-wide page look (Studio › Style › Custom pages) that every
// "Page content" section follows unless its "Style this page on its own" switch is on.
export const CurrentPageContext = createContext<{ title?: string; body?: string; pageStyle?: Record<string, any>;
  /** A blog post's date (YYYY-MM-DD), cover photo, author and tags, shown under its title. */
  postDate?: string; postCover?: string; postAuthor?: string; postTags?: string[];
  /** Shown under the body, inside the same column (a blog post's comments). */
  after?: ReactNode } | null>(null);
const PAGE_STYLE_KEYS = [
  "showEyebrow", "eyebrow", "titleSize", "titleUppercase", "bodySize", "align", "maxWidth", "textColor", "headingColor",
  "titleFont", "titleSizePx", "titleSizePxMobile", "titleWeight", "showRule", "ruleColor", "ruleWidth", "ruleSpacing",
  "textMeasure", "textWidthPx", "topSpacing", "headerWidth",
];
/** Text width choices (Studio › Style › Custom pages › Text width); "full" = the whole column. */
const PAGE_TEXT_MEASURES: Record<string, string> = { readable: "62ch", comfortable: "75ch", wide: "90ch" };
const pageNum = (v: any, min: number, max: number) => {
  const n = Number(v);
  return v === "" || v == null || !Number.isFinite(n) ? undefined : Math.max(min, Math.min(max, n));
};

const PAGE_TITLE_SIZES: Record<string, string> = { sm: "text-3xl", md: "text-4xl md:text-5xl", lg: "text-5xl md:text-7xl", xl: "text-6xl md:text-8xl" };
const PAGE_BODY_SIZES: Record<string, string> = { sm: "text-[15px]", md: "text-[17px]", lg: "text-[20px]" };

/** Renders a custom page's own title and text, so it can be placed, styled and reordered like any section. */
export function PageContentSection({ settings: own, enableAnimations }: any) {
  const page = useContext(CurrentPageContext);
  // Default: follow the site-wide page look so every custom page matches. "Use its own style"
  // (ownStyle) lets one page keep the section's own values instead.
  const settings = own?.ownStyle || !page?.pageStyle
    ? own
    : { ...own, ...Object.fromEntries(PAGE_STYLE_KEYS.map((k) => [k, page.pageStyle![k]])) };
  const titleId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const align = aClass({ align: settings.align || "left" });
  const title = settings.titleOverride || page?.title || fb("PageContentSection.page.title");
  const body = settings.bodyOverride
    ? settings.bodyOverride.split(/\n{2,}/).map((p: string) => `<p>${p.replace(/[<>&]/g, (c: string) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" } as any)[c]).replace(/\n/g, "<br/>")}</p>`).join("")
    : sampleHtml(page?.body, "<p>Your page text appears here. Write it in the designer › Pages.</p>");
  // "half" and "story" (24 December 2026): the page's words large beside one photo, either half the screen each or in
  // columns with space around them. CSS `.fm-half*` and `.fm-story*` (styles/page-parts.css).
  if (settings.design === "half" || settings.design === "story") {
    const half = settings.design === "half";
    const photo = settings.imageUrl
      ? <StyledImage src={settings.imageUrl} settings={settings} fieldKey="imageUrl" decoding="async" loading={half ? undefined : "lazy"} sizes="(min-width: 768px) 50vw, 100vw" alt={settings.imageAlt || ""} />
      : null;
    const words = (
      <>
        {settings.showTitle !== false && <h1 className={half ? "fm-half-title" : "fm-half-title fm-story-title"} style={hStyle(settings)} data-theme-field="titleOverride">{title}</h1>}
        {settings.showBody !== false && body && <div className="fm-half-body prose-links" data-rows={settings.bodyRows === "lines" || settings.bodyRows === "side" ? settings.bodyRows : undefined} data-heads={settings.rowHeads === "plain" ? "plain" : undefined} data-page-body="" dangerouslySetInnerHTML={{ __html: body }} />}
        {settings.linkText && <p className="fm-half-foot"><a href={siteHref(settings.linkUrl)} className="fm-names-more"><span data-theme-field="linkText">{settings.linkText}</span></a></p>}
      </>
    );
    return half ? (
      <section className="fm-half" data-inset={settings.photoInside === true ? "" : undefined} data-side={settings.photoSide === "left" ? "left" : undefined} style={bgStyle(settings)}>
        <div className="fm-half-words" data-studio-spacing="" style={spacingStyle(settings)}>{words}</div>
        {photo && <div className="fm-half-photo">{photo}</div>}
      </section>
    ) : (
      <section style={bgStyle(settings)}>
        <div className="fm-story-in" data-studio-spacing="" data-side={settings.photoSide === "left" ? "left" : undefined} data-at={settings.wordsStart === "edge" ? "edge" : undefined} data-title={settings.titleBeside === true && !photo ? "beside" : undefined} style={spacingStyle(settings)}>
          <div className="fm-story-words">{words}</div>
          {photo && <div className="fm-story-photo">{photo}</div>}
        </div>
      </section>
    );
  }
  // Option D "Ruled" pieces — each value comes from Style › Custom pages or the section's own fields.
  const lineUp = settings.maxWidth === "header";
  // "full", a side-margin width (`min(…)` from contentMaxWidth) or a px Content width (up to 2560, like the header).
  const headerWidth = settings.headerWidth === "full" ? "100%"
    : typeof settings.headerWidth === "string" && /^min\(100%, max\(320px, calc\(100% - \d+(\.\d+)?vw\)\)\)$/.test(settings.headerWidth) ? settings.headerWidth
    : pageNum(settings.headerWidth, 800, 2560) ?? 1200;
  const sizeD = pageNum(settings.titleSizePx, 0, 200) || 0;
  const sizeM = pageNum(settings.titleSizePxMobile, 0, 120) || sizeD;
  const ruleSpacing = pageNum(settings.ruleSpacing, 0, 96);
  const topSpacing = pageNum(settings.topSpacing, 0, 160);
  const ruleWidth = pageNum(settings.ruleWidth, 0, 8) ?? 2;
  // An exact width (px) wins over the named choice; "full" (or nothing set) leaves the whole column.
  const textWidthPx = pageNum(settings.textWidthPx, 0, 2000) || 0;
  const textMax = textWidthPx ? `${textWidthPx}px` : PAGE_TEXT_MEASURES[settings.textMeasure];
  const textPlace = settings.align === "center" ? { marginInline: "auto" } : settings.align === "right" ? { marginLeft: "auto" } : {};
  const titleCss = [
    sizeM ? `@media (max-width:767px){[data-page-title="${titleId}"]{font-size:${sizeM}px !important;}}` : "",
    sizeD ? `@media (min-width:768px){[data-page-title="${titleId}"]{font-size:${sizeD}px !important;}}` : "",
  ].join("");
  const titleStyle: Record<string, any> = {
    // "Uppercase title" off must also beat the Riso heading treatment (h1 is uppercased by the theme CSS).
    ...(settings.titleUppercase === false ? { textTransform: "none" } : {}),
    ...hStyle(settings),
    ...(settings.titleFont ? { fontFamily: `'${String(settings.titleFont).replace(/['"\\;{}<>]/g, "")}', var(--heading-font, sans-serif)` } : {}),
    ...(settings.titleWeight ? { fontWeight: Number(settings.titleWeight) || undefined } : {}),
    ...(sizeD || sizeM ? { lineHeight: 0.92 } : {}),
    ...(ruleSpacing != null ? { marginBottom: settings.showRule ? 0 : ruleSpacing } : {}),
  };
  return (
    <section style={{ ...bgStyle(settings), ...(settings.textColor ? { color: settings.textColor } : {}) }}>
      {titleCss && <style>{titleCss}</style>}
      <div
        className={`py-16 px-6 mx-auto ${lineUp ? "" : mw(settings, "max-w-2xl")}`}
        data-studio-spacing=""
        style={{ ...(lineUp ? { maxWidth: headerWidth } : {}), ...(topSpacing != null ? { paddingTop: topSpacing } : {}), ...spacingStyle(settings) }}
      >
        <AnimationContainer enabled={enableAnimations}>
          <div className={align}>
            {settings.showEyebrow !== false && settings.eyebrow && (
              <p className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-50 mb-4" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>
            )}
            {settings.showTitle !== false && (
              <h1
                data-page-title={titleId} data-theme-field="titleOverride"
                className={`${PAGE_TITLE_SIZES[settings.titleSize] || PAGE_TITLE_SIZES.md} ${settings.titleWeight ? "" : "font-black"} tracking-tight ${ruleSpacing != null || settings.showRule ? "" : "mb-10"} ${settings.titleUppercase === false ? "" : "uppercase"}`}
                style={titleStyle}
              >
                {title}
              </h1>
            )}
            {settings.showTitle !== false && page?.postDate && settings.showPostDate !== false && (
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] opacity-60" style={bStyle(settings)} data-post-date="">
                <time dateTime={page.postDate}>{formatArticleDate(page.postDate)}</time>
                {page.postAuthor && settings.showPostAuthor !== false && <span data-post-author="">{" · "}{(settings.postByText ?? fb("PageContentSection.postByText")).replace("{author}", page.postAuthor)}</span>}
                {(page.postTags || []).length > 0 && settings.showPostTags !== false && <span data-post-tags="">{" · "}{(page.postTags || []).join(", ")}</span>}
              </p>
            )}
          </div>
          {settings.showRule && (
            <hr
              aria-hidden="true"
              style={{
                border: 0,
                borderTop: `${ruleWidth}px solid ${settings.ruleColor || "rgb(var(--fg-rgb, 255, 255, 255))"}`,
                marginBlock: `${ruleSpacing ?? 32}px`,
              }}
            />
          )}
          {settings.showBody !== false && page?.postCover && settings.showPostCover !== false && (
            <ResponsiveImage src={page.postCover} sizes="(min-width: 1024px) 900px, 100vw" alt="" decoding="async"
              className="w-full aspect-[3/2] md:aspect-[2/1] object-cover mb-10" data-post-cover="" />
          )}
          {settings.showBody !== false && (
            <div
              className={`leading-[1.8] ${PAGE_BODY_SIZES[settings.bodySize] || PAGE_BODY_SIZES.md} ${align} ${textMax ? "" : "max-w-none"}
                [&_p]:mb-6 [&_h1]:text-4xl [&_h1]:font-black [&_h1]:mb-8 [&_h1]:mt-12 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mb-5 [&_h2]:mt-10
                [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mb-4 [&_h3]:mt-8 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-6 [&_li]:mb-2
                [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-6 [&_strong]:font-bold [&_em]:italic [&_img]:my-8 [&_img]:max-w-full
                [&_a]:underline [&_a]:underline-offset-4 [&_a]:text-[var(--accent)] [&_a]:hover:opacity-80
                [&_blockquote]:border-l-4 [&_blockquote]:border-current/20 [&_blockquote]:pl-6 [&_blockquote]:italic [&_blockquote]:opacity-80 [&_blockquote]:my-8
                [&_h4]:text-lg [&_h4]:font-bold [&_h4]:mb-3 [&_h4]:mt-6 [&_s]:line-through [&_img]:inline-block [&_img]:h-auto
                [&_.ql-align-center]:text-center [&_.ql-align-right]:text-right [&_.ql-align-justify]:text-justify
                [&_.ql-indent-1]:pl-8 [&_.ql-indent-2]:pl-16 [&_.ql-indent-3]:pl-24 [&_.ql-indent-4]:pl-32
                [&_iframe]:w-full [&_iframe]:aspect-video [&_iframe]:my-8 [&_iframe]:border-0
                [&_hr]:my-10 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-current/20`}
              style={{ ...bStyle(settings), ...(textMax ? { maxWidth: textMax, ...textPlace } : {}) }}
              dangerouslySetInnerHTML={{ __html: body }}
            />
          )}
        </AnimationContainer>
        {page?.after}
      </div>
    </section>
  );
}

// ──────────────────────────────
// STUDIO 2.6 SECTION LIBRARY
// ──────────────────────────────

/** The email box shared by Newsletter and Newsletter sign-up (pop-up): it really signs people up. */
function NewsletterForm({ settings, type, source, buttonClassName = "" }: { settings: any; type: string; source: string; buttonClassName?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const word = (key: string) => settings[key] ?? fb(`${type}.${key}`);
  const inputId = useId();
  const submit = async (e: any) => {
    e.preventDefault();
    if (status === "sending") return;
    if (!isEmailAddress(email)) { setStatus("error"); return; }
    // The Studio preview shows the thank-you message without adding the address to the list.
    if (inStudioPreview()) { setStatus("done"); return; }
    setStatus("sending");
    try { await subscribeNewsletter(email, source); setStatus("done"); setEmail(""); }
    catch { setStatus("error"); }
  };
  if (status === "done") {
    return <p role="status" className="text-sm" style={bStyle(settings)} data-theme-field="successMessage">{word("successMessage")}</p>;
  }
  // On a template the button looks like the template's others (fm-newsletter-btn), unless this section gives it its
  // own shape: a button style or corner set in the section's Style tab wins.
  const ownShape = settings.btnStyle === "outline" || settings.btnStyle === "ghost" || settings.btnRadius != null;
  return (
    <>
      <form className="flex gap-2" onSubmit={submit} noValidate>
        <label htmlFor={inputId} className="sr-only">{word("placeholder")}</label>
        <input
          id={inputId}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (status === "error") setStatus("idle"); }}
          aria-invalid={status === "error" || undefined}
          placeholder={word("placeholder")}
          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-full px-5 py-3 text-xs text-white focus:border-white/30 transition-all outline-none"
        />
        <MagneticButton
          magnetic={!!settings.btnMagnetic}
          type="submit"
          disabled={status === "sending"}
          className={`fm-active${ownShape ? "" : " fm-newsletter-btn"} rounded-full px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 ${hoverEffectClassName(settings.hoverEffect) || "transition-all"} ${buttonClassName}`}
          style={{ backgroundColor: settings.accentColor || "var(--btn-bg, #fff)", color: "var(--btn-text, #000)", ...btnS(settings) }}
        >
          <Send size={12} aria-hidden="true" />
          <span data-theme-field="buttonLabel">{word("buttonLabel")}</span>
        </MagneticButton>
      </form>
      {status === "error" && <p role="alert" className="text-xs" style={{ color: "var(--danger, #e8402a)" }} data-theme-field="errorMessage">{word("errorMessage")}</p>}
    </>
  );
}

// FEATURED COLLECTION — books from one shop category, with a "View all" link to that collection.
export function FeaturedCollectionSection({ settings, books, onProductClick, enableAnimations }: any) {
  const sc = useSectionCopy();
  const design = useSectionDesign();
  const { formatBookPrice } = useCurrency();
  const category = String(settings.productCategory || "").trim();
  const limit = Math.max(1, Math.min(12, settings.productLimit ?? 4));
  const items = selectBooks(books, { source: "category", category, sort: settings.productSort, categories: design?.categories }).slice(0, limit);
  const cols = Math.max(2, Math.min(6, settings.columnsDesktop ?? 4));
  const mobileCols = Math.max(1, Math.min(3, settings.columnsMobile ?? 2));
  const gridId = `featured-collection-${settings.__sectionId || "section"}`;
  const title = settings.title ?? fb("FeaturedCollectionSection.title");
  const viewAll = settings.viewAllText ?? fb("FeaturedCollectionSection.viewAllText");
  const href = siteHref(category ? `/collections/${slugify(category)}` : "/?catalog=true");
  if (!items.length) return null;
  return (
    <section style={bgStyle(settings)}>
      <style>{`
        .${gridId} { grid-template-columns: repeat(${mobileCols}, minmax(0, 1fr)); }
        @media (min-width: 768px) { .${gridId} { grid-template-columns: repeat(${cols}, minmax(0, 1fr)); } }
      `}</style>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={`mb-8 flex flex-wrap items-end gap-4 ${settings.align === "center" ? "justify-center text-center" : settings.align === "right" ? "justify-end text-right" : "justify-between"}`}>
            <div>
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              {title && <h2 className="text-3xl md:text-4xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
            </div>
            {viewAll && <a href={href} className="text-[11px] font-bold tracking-[0.2em] uppercase underline underline-offset-4" style={bStyle(settings)} data-theme-field="viewAllText">{viewAll}</a>}
          </div>
        </AnimationContainer>
        <div className={`${gridId} grid gap-6`}>
          {items.map((book: any, idx: number) => (
            <AnimationContainer className="min-w-0" key={book.id || idx} enabled={enableAnimations} delay={idx * 0.05}>
              <a
                href={productCardHref(book)}
                className="fm-card group block min-w-0 cursor-pointer"
                aria-label={sc("sectionViewBook", { title: book.title })}
                onClick={(e) => followInPage(e, () => onProductClick?.(book))}
              >
                <div className="fm-photo-frame relative overflow-hidden bg-white/5" style={{ aspectRatio: "3 / 4" }}>
                  {book.photos?.[0]?.url ? <><PhotoToneDefs photo={book.photos[0]} /><img loading="lazy" src={book.photos[0].url} {...photoSrcSet(book.photos[0], gridPhotoSizes([{ from: 0, cols: mobileCols }, { from: 768, cols }], { photo: book.photos[0], frame: "3 / 4" }))} alt={book.title} decoding="async" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"  style={framingStyle(book.photos[0])} /></> : <NoPhoto title={book.title} />}
                </div>
                <h3 className="fm-card-title mt-3 text-[15px] leading-snug" style={hStyle(settings)}>{book.title}</h3>
                {settings.showPrices !== false && (
                  <p className="fm-card-price-wrap text-sm fm-muted">
                    {showsSale(book) && <span className="fm-card-price-old line-through opacity-60 mr-1.5">{formatBookPrice(book, true)}</span>}
                    <span className="fm-card-price">{formatBookPrice(book)}</span>
                  </p>
                )}
              </a>
            </AnimationContainer>
          ))}
        </div>
      </div>
    </section>
  );
}

// BOOK SPOTLIGHT — one book, large. Blank book = the book on a book page, else the first book.
export function BookSpotlightSection({ settings, books, onProductClick, enableAnimations }: any) {
  const { book: pageBook } = useSectionPage();
  const { formatBookPrice } = useCurrency();
  const target: any = settings.productSlug ? pickBook(books, settings) : (pageBook || pickBook(books, settings));
  if (!target) return null;
  const photo = target.photos?.[0]?.url;
  const coverRight = settings.imagePosition === "right";
  const eyebrow = settings.eyebrow ?? fb("BookSpotlightSection.eyebrow");
  const cta = settings.ctaText ?? fb("BookSpotlightSection.ctaText");
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className="fm-card grid md:grid-cols-2 gap-10 items-center">
            <div className={`fm-photo-frame aspect-[3/4] overflow-hidden bg-white/5 ${coverRight ? "md:order-2" : ""}`}>
              {photo ? <><PhotoToneDefs photo={target.photos?.[0]} /><img loading="lazy" src={photo} {...photoSrcSet(target.photos?.[0], FEATURE_PHOTO_SIZES)} decoding="async" className="w-full h-full object-cover" style={framingStyle(target.photos?.[0])} alt={target.title} /></> : <NoPhoto title={target.title} />}
            </div>
            <div className="space-y-5">
              {eyebrow && <p className="text-[10px] font-bold tracking-[0.3em] uppercase" style={{ color: settings.accentColor || "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{eyebrow}</p>}
              <h2 className="fm-card-title text-3xl md:text-5xl font-bold uppercase leading-none" style={hStyle(settings)}>{target.title}</h2>
              {target.authorName && <p className="text-sm fm-muted" style={bStyle(settings)}>{target.authorName}</p>}
              {settings.quote && (
                <blockquote className="border-l-2 pl-4 space-y-2" style={{ borderColor: settings.accentColor || "var(--accent, #e8402a)" }}>
                  <p className="text-lg leading-relaxed" style={bStyle(settings)} data-theme-field="quote">“{settings.quote}”</p>
                  {settings.quoteSource && <footer className="text-[11px] tracking-[0.2em] uppercase fm-muted" data-theme-field="quoteSource">{settings.quoteSource}</footer>}
                </blockquote>
              )}
              {settings.showDescription !== false && target.description && (
                <p className="text-sm leading-relaxed line-clamp-4 fm-muted" style={bStyle(settings)}>{String(target.description).replace(/<[^>]+>/g, " ")}</p>
              )}
              {settings.showPrice !== false && <p className="fm-card-price-wrap text-2xl font-bold" style={bStyle(settings)}><span className="fm-card-price">{formatBookPrice(target)}</span></p>}
              {cta && (
                <MagneticButton
                  magnetic={!!settings.btnMagnetic}
                  onClick={() => onProductClick?.(target)}
                  className="px-8 py-3.5 rounded-full text-[10px] tracking-[0.3em] font-bold uppercase"
                  style={{ backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) }}
                >
                  <span data-theme-field="ctaText">{cta}</span>
                </MagneticButton>
              )}
            </div>
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// PRAISE & PRESS QUOTES
const QUOTE_SIZES: Record<string, string> = { sm: "text-base", md: "text-xl", lg: "text-2xl md:text-3xl" };
export function PraiseQuotesSection({ settings, enableAnimations }: any) {
  const items = sampleInPreview(visibleBlocks(settings.items || settings.blocks || []), [{ quote: "Add quotes from reviews or other writers as blocks.", source: "Studio" }]);
  const title = settings.title ?? fb("PraiseQuotesSection.title");
  const textAlign = aClass(settings);
  const grid = settings.layout === "grid";
  if (!items.length) return null;
  // "beside" (25 December 2026): the quote large in the heading font, and a few plain words with a link at its side.
  if (settings.layout === "beside") return (
    <section style={bgStyle(settings)}>
      <div className="fm-quote-side" data-studio-spacing="" style={spacingStyle(settings)}>
        <div className="fm-quote-side-list">
          {title && <h2 className="sr-only" data-theme-field="title">{title}</h2>}
          {items.map((item: any, idx: number) => <figure key={item.id || idx} {...blockEditAttrs(item, idx)}>
            <blockquote style={hStyle(settings)}><span data-theme-field="quote">{item.quote}</span></blockquote>
            {item.source && <figcaption data-theme-field="source">{item.source}</figcaption>}
          </figure>)}
        </div>
        {(settings.note || settings.linkText) && <div className="fm-quote-side-note">
          {settings.note && <p style={bStyle(settings)} data-theme-field="note">{settings.note}</p>}
          {settings.linkText && <a href={siteHref(settings.linkUrl)} className="fm-names-more"><span data-theme-field="linkText">{settings.linkText}</span></a>}
        </div>}
      </div>
    </section>
  );
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-5xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || title) && (
            <div className={`mb-10 ${textAlign}`}>
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              {title && <h2 className="text-3xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
            </div>
          )}
          <div className={grid ? "grid md:grid-cols-2 gap-6" : "space-y-12"}>
            {items.map((item: any, idx: number) => (
              <figure key={item.id || idx} {...blockEditAttrs(item, idx)} className={`${textAlign} ${grid ? "p-6 border border-white/10" : ""}`}>
                <span aria-hidden="true" className="block text-5xl leading-none font-bold" style={{ color: settings.accentColor || "var(--accent, #e8402a)" }}>“</span>
                <blockquote className={`${QUOTE_SIZES[settings.quoteSize] || QUOTE_SIZES.lg} leading-snug`} style={bStyle(settings)}>
                  <span data-theme-field="quote">{item.quote}</span>
                </blockquote>
                {(item.source || item.publication) && (
                  <figcaption className="mt-4 text-[11px] tracking-[0.2em] uppercase fm-muted">
                    <span data-theme-field="source">{item.source}</span>
                    {item.publication && <>{item.source ? " · " : ""}{item.linkUrl ? <a href={siteHref(item.linkUrl)} className="underline underline-offset-4"><cite data-theme-field="publication">{item.publication}</cite></a> : <cite data-theme-field="publication">{item.publication}</cite>}</>}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// TEAM — people with a photo, their name, what they do and a few words (reusable lists, 2 December 2026).
const TEAM_COLUMNS: Record<number, string> = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-2 lg:grid-cols-4" };
export function TeamSection({ settings, enableAnimations }: any) {
  const items = sampleInPreview(visibleBlocks(settings.items || settings.blocks || []), [{ name: "Add people as blocks", role: "What they do", imageUrl: "" }]);
  const title = settings.title ?? fb("TeamSection.title");
  const textAlign = aClass(settings);
  const cols = TEAM_COLUMNS[Number(settings.columns) || 3] || TEAM_COLUMNS[3];
  const round = settings.photoShape === "round";
  if (!items.length) return null;
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || title || settings.subtitle) && (
            <div className={`mb-10 ${textAlign}`}>
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              {title && <h2 className="text-3xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
              {settings.subtitle && <p className="mt-3 text-sm leading-relaxed fm-muted" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            </div>
          )}
          <ul className={`grid grid-cols-2 ${cols} gap-x-4 gap-y-8 md:gap-8`} data-team-list="">
            {items.map((item: any, idx: number) => (
              <li key={item.id || idx} {...blockEditAttrs(item, idx)} className={textAlign} data-team-member="">
                {settings.showPhotos !== false && (
                  <div data-photo-frame="" className={`overflow-hidden mb-4 ${round ? "aspect-square rounded-full max-w-[12rem]" : "aspect-[4/5]"} ${textAlign.includes("center") ? "mx-auto" : ""}`} style={{ background: "rgba(var(--fg-rgb), .08)" }}>
                    {item.imageUrl && <ResponsiveImage src={item.imageUrl} media={item[mediaKey("imageUrl")]} phone={phonePhoto(item, "imageUrl")} sizes="(min-width: 768px) 33vw, 50vw" alt={item.alt || item.name || ""} loading="lazy" decoding="async" className="w-full h-full object-cover" />}
                  </div>
                )}
                <h3 className="text-lg font-semibold" style={hStyle(settings)} data-theme-field="name">{item.name}</h3>
                {item.role && <p className="text-[11px] tracking-[0.2em] uppercase mt-1 fm-muted" style={bStyle(settings)} data-theme-field="role">{item.role}</p>}
                {item.bio && <p className="text-sm leading-relaxed mt-3" style={bStyle(settings)} data-theme-field="bio">{item.bio}</p>}
                {item.linkUrl && item.linkText && <a href={siteHref(item.linkUrl)} className="inline-block mt-3 text-sm underline underline-offset-4" data-theme-field="linkText">{item.linkText}</a>}
              </li>
            ))}
          </ul>
        </AnimationContainer>
      </div>
    </section>
  );
}

// APP BLOCK — a block an app added in Settings › Apps offers (plan "Studio to Shopify/Squarespace level", phase 4.5):
// the app's own page in a closed-off frame (appBlocks.ts), with the section's usual title, words, width and colours
// around it. Studio's preview shows a card in its place, so the preview never runs an app's page; a section whose app
// was removed shows nothing to shoppers.
export function AppBlockSection({ settings, enableAnimations }: any) {
  const blocks = useAppBlocks();
  const block = blocks.find(b => b.appId === settings.appId);
  const preview = inStudioPreview();
  const textAlign = aClass(settings);
  // Read after mount (the page's address), so the frame loads once with the right product and never during prerender.
  const [product, setProduct] = useState<string | null | undefined>(undefined);
  useEffect(() => { setProduct(productSlugOf(window.location.pathname)); }, []);
  const sample = preview ? (block
    ? { title: block.name, note: `${block.appName} shows its ${block.name.toLowerCase()} here on your live shop.` }
    : { title: "App block", note: blocks.length ? "Pick which app's block to show in this section's settings." : "Add an app that offers a block in Settings › Apps, then pick it here." }) : null;
  if (!block && !sample) return null;
  const height = block?.height ?? 200;
  return (
    <section style={bgStyle(settings)} data-app-block={block?.appId || ""}>
      <div className={`py-16 px-6 mx-auto ${mw(settings, "max-w-5xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || settings.title || settings.subtitle) && (
            <div className={`mb-8 ${textAlign}`}>
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              {settings.title && <h2 className="text-3xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
              {settings.subtitle && <p className="mt-3 text-sm leading-relaxed fm-muted" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            </div>
          )}
          {sample ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 text-center" style={{ minHeight: Math.min(height, 320), borderColor: "rgba(var(--fg-rgb), .25)", background: "rgba(var(--fg-rgb), .04)" }} data-app-block-preview="">
              <p className="text-base font-semibold" style={hStyle(settings)}>{sample.title}</p>
              <p className="text-sm fm-muted max-w-md" style={bStyle(settings)}>{sample.note}</p>
            </div>
          ) : block && (product === undefined ? <div style={{ height }} aria-hidden="true" /> : (
            <iframe src={appBlockSrc(block, shopProfile.shopId, product)} title={block.name} loading="lazy"
              sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin"
              className="block w-full border-0" style={{ height, colorScheme: "normal" }} data-app-block-frame="" />
          ))}
        </AnimationContainer>
      </div>
    </section>
  );
}

// FORM — the owner's own questions (plan "Studio to Shopify/Squarespace level", phase 5, 2 December 2026). Name and email
// come first; each question block is a short or long answer, one choice, several choices, a tick box, a date or a number.
// Choice lists always end in Other with a box for the person's own words. Answers reach the shop's Messages inbox.
export function FormSection({ settings, enableAnimations }: any) {
  const word = (k: string) => settings[k] ?? fb(`FormSection.${k}`);
  const otherWord = word("otherChoice");
  const preview = inStudioPreview();
  const sampleQuestions = [{ id: "sample-1", label: "What would you like to ask?", kind: "long", options: "", required: "yes" }];
  const questions = questionsOf(sampleInPreview(visibleBlocks(settings.items || []), sampleQuestions));
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [who, setWho] = useState({ name: "", email: "", message: "", website: "" });
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const uid = useId();
  const reply = (id: string, patch: Reply) => setReplies(r => ({ ...r, [id]: { ...r[id], ...patch } }));
  const showMessage = settings.showMessage === true || !questions.length;
  const submit = async (e: any) => {
    e.preventDefault();
    if (status === "sending") return;
    if (who.website) { setStatus("sent"); return; }
    const blank = missingAnswers(questions, replies, otherWord);
    setMissing(blank);
    if (blank.length) {
      if (typeof document !== "undefined") document.getElementById(`${uid}-${blank[0]}`)?.focus();
      return;
    }
    // Never send from the Studio preview (the thank-you shows instead, or the error words with `form=error`).
    if (preview) {
      setStatus(/[?&]form=error/.test(window.location.search) ? "error" : "sent");
      return;
    }
    setStatus("sending");
    const formName = String(settings.formName || settings.title || "").trim();
    const { answers, message } = formMessage(questions, replies, otherWord, who.message, formName);
    try {
      await submitContactMessage({
        name: who.name.trim(), email: who.email.trim(), subject: formName, message, form: formName, answers,
        page: typeof window !== "undefined" ? window.location.pathname : "",
      });
      setStatus("sent");
    } catch (err) {
      console.error("Form failed", err);
      setStatus("error");
    }
  };
  const req = <span className="fm-form-req" aria-hidden="true">*</span>;
  return (
    <section style={bgStyle(settings)} data-form-section="">
      <div className={`py-12 md:py-16 px-6 mx-auto ${mw(settings, "max-w-3xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className="fm-contact-card">
            {settings.eyebrow && <p className="fm-contact-eyebrow" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h2 className="fm-contact-title" style={hStyle(settings)} data-theme-field="title">{settings.title ?? fb("FormSection.title")}</h2>
            {settings.subtitle && <p className="fm-contact-muted mt-2" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            {status === "sent" ? (
              <div className="fm-contact-done" role="status" data-theme-field="successMessage">{word("successMessage")}</div>
            ) : (
              <form className="mt-6 grid gap-5" onSubmit={submit}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={who.website} onChange={e => setWho(w => ({ ...w, website: e.target.value }))} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="fm-contact-field"><span><span data-theme-field="nameLabel">{word("nameLabel")}</span>{req}</span>
                    <input type="text" required maxLength={120} autoComplete="name" value={who.name} onChange={e => setWho(w => ({ ...w, name: e.target.value }))} className="fm-contact-input" /></label>
                  <label className="fm-contact-field"><span><span data-theme-field="emailLabel">{word("emailLabel")}</span>{req}</span>
                    <input type="email" required maxLength={254} autoComplete="email" value={who.email} onChange={e => setWho(w => ({ ...w, email: e.target.value }))} className="fm-contact-input" /></label>
                </div>
                {questions.map((q, i) => {
                  const r = replies[q.id] || {};
                  const id = `${uid}-${q.id}`;
                  const bad = missing.includes(q.id);
                  const hintId = q.hint ? `${id}-hint` : undefined;
                  const errId = bad ? `${id}-err` : undefined;
                  const described = [hintId, errId].filter(Boolean).join(" ") || undefined;
                  const title = <><span>{q.label}</span>{q.required && req}</>;
                  const hint = q.hint && <span id={hintId} className="fm-form-hint">{q.hint}</span>;
                  const err = bad && <span id={errId} className="fm-form-error" role="alert" data-theme-field="missingMessage">{word("missingMessage")}</span>;
                  const otherBox = (on: boolean) => on && (
                    <input type="text" maxLength={200} aria-label={`${q.label}: ${otherWord}`} placeholder={word("otherPlaceholder")} value={r.other || ""} onChange={e => reply(q.id, { other: e.target.value })} className="fm-contact-input" />
                  );
                  const attrs = blockEditAttrs({ id: q.id }, i);
                  if (q.kind === "choice" || q.kind === "choices") {
                    const many = q.kind === "choices";
                    const picked = many ? (r.picked || []) : [r.value || ""];
                    const toggle = (v: string) => many
                      ? reply(q.id, { picked: picked.includes(v) ? picked.filter(p => p !== v) : [...picked, v] })
                      : reply(q.id, { value: v });
                    return (
                      <fieldset key={q.id} className="fm-contact-field" aria-describedby={described} {...attrs}>
                        <legend className="mb-2">{title}</legend>
                        {hint}
                        <div className="grid gap-2" id={id} tabIndex={-1}>
                          {[...q.options, OTHER].map(v => (
                            <label key={v} className="fm-form-option">
                              <input type={many ? "checkbox" : "radio"} name={id} value={v} checked={picked.includes(v)} onChange={() => toggle(v)} />
                              <span data-theme-field={v === OTHER ? "otherChoice" : undefined}>{v === OTHER ? otherWord : v}</span>
                            </label>
                          ))}
                        </div>
                        {otherBox(picked.includes(OTHER))}
                        {err}
                      </fieldset>
                    );
                  }
                  if (q.kind === "tick") {
                    return (
                      <div key={q.id} className="fm-contact-field" {...attrs}>
                        <label className="fm-form-option">
                          <input id={id} type="checkbox" checked={r.value === "yes"} onChange={e => reply(q.id, { value: e.target.checked ? "yes" : "" })} aria-describedby={described} />
                          <span>{title}</span>
                        </label>
                        {hint}
                        {err}
                      </div>
                    );
                  }
                  const common = { id, value: r.value || "", onChange: (e: any) => reply(q.id, { value: e.target.value }), className: "fm-contact-input", "aria-describedby": described, "aria-invalid": bad || undefined };
                  return (
                    <div key={q.id} className="fm-contact-field" {...attrs}>
                      <label htmlFor={id}>{title}</label>
                      {hint}
                      {q.kind === "long" ? <textarea rows={4} maxLength={2000} {...common} className="fm-contact-input resize-y" />
                        : <input type={q.kind === "date" ? "date" : q.kind === "number" ? "number" : "text"} maxLength={q.kind === "short" ? 500 : undefined} inputMode={q.kind === "number" ? "decimal" : undefined} {...common} />}
                      {err}
                    </div>
                  );
                })}
                {showMessage && (
                  <label className="fm-contact-field"><span data-theme-field="messageLabel">{word("messageLabel")}</span>
                    <textarea rows={4} maxLength={5000} required={!questions.length} value={who.message} onChange={e => setWho(w => ({ ...w, message: e.target.value }))} className="fm-contact-input resize-y" /></label>
                )}
                {status === "error" && <p className="fm-form-error" role="alert" data-theme-field="errorMessage">{word("errorMessage")}</p>}
                <div className="flex flex-wrap items-center gap-4">
                  <button type="submit" disabled={status === "sending"} className="fm-contact-send disabled:opacity-60" {...btnP(settings)}>
                    <span data-theme-field="buttonLabel">{status === "sending" ? word("sendingLabel") : word("buttonLabel")}</span>
                  </button>
                  {settings.note && <span className="fm-contact-muted text-sm" data-theme-field="note">{settings.note}</span>}
                </div>
              </form>
            )}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// STOCKISTS — where to find the shop's things: shop name, town, address and a link (reusable lists, 2 December 2026).
export function StockistsSection({ settings, enableAnimations }: any) {
  const items = sampleInPreview(visibleBlocks(settings.items || settings.blocks || []), [{ name: "Add places as blocks", town: "Town", address: "Street address" }]);
  const title = settings.title ?? fb("StockistsSection.title");
  const textAlign = aClass(settings);
  if (!items.length) return null;
  // Grouped by region when any place has one ("Ontario", "Online"); places with none come first.
  const groups: { region: string; places: any[] }[] = [];
  items.forEach((item: any) => {
    const region = String(item.region || "").trim();
    const group = groups.find(g => g.region === region) || (groups.push({ region, places: [] }), groups[groups.length - 1]);
    group.places.push(item);
  });
  groups.sort((a, b) => (a.region ? 1 : 0) - (b.region ? 1 : 0));
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-5xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(settings.eyebrow || title || settings.subtitle) && (
            <div className={`mb-10 ${textAlign}`}>
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase mb-2" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              {title && <h2 className="text-3xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
              {settings.subtitle && <p className="mt-3 text-sm leading-relaxed fm-muted" style={bStyle(settings)} data-theme-field="subtitle">{settings.subtitle}</p>}
            </div>
          )}
          {groups.map(group => (
            <div key={group.region || "-"} className="mb-10 last:mb-0" data-stockist-group={group.region}>
              {group.region && <h3 className={`text-sm tracking-[0.18em] uppercase font-semibold mb-5 pb-3 border-b ${textAlign}`} style={{ ...hStyle(settings), borderColor: "rgba(var(--fg-rgb), .2)" }}>{group.region}</h3>}
              <ul className={`grid gap-x-8 gap-y-6 ${settings.layout === "list" ? "" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                {group.places.map((item: any) => { const index = items.indexOf(item); return (
                  <li key={item.id || index} {...blockEditAttrs(item, index)} className={textAlign} data-stockist="">
                    <p className="font-semibold" style={hStyle(settings)}>{item.linkUrl ? <a href={siteHref(item.linkUrl)} className="underline-offset-4 hover:underline" data-theme-field="name">{item.name}</a> : <span data-theme-field="name">{item.name}</span>}</p>
                    {item.address && <p className="text-sm leading-relaxed mt-1" style={bStyle(settings)} data-theme-field="address">{item.address}</p>}
                    {item.town && <p className="text-sm fm-muted" style={bStyle(settings)} data-theme-field="town">{item.town}</p>}
                    {item.note && <p className="text-xs mt-1 fm-muted" style={bStyle(settings)} data-theme-field="note">{item.note}</p>}
                  </li>
                ); })}
              </ul>
            </div>
          ))}
        </AnimationContainer>
      </div>
    </section>
  );
}

// TABLE — sizes, prices, opening times: a few columns under their headings, one block a row (24 December 2026).
// CSS `.fm-table*` (styles/page-parts.css). Wider than the screen, it scrolls sideways inside itself.
const TABLE_MAX = 6;
export function TableSection({ settings, enableAnimations }: any) {
  const rows = sampleInPreview(visibleBlocks(settings.items || []), [{ c1: "Add rows as blocks", c2: "", c3: "" }]);
  const titleId = useId();
  if (!rows.length) return null;
  const cols = Array.from({ length: Math.max(2, Math.min(TABLE_MAX, Number(settings.columns) || 3)) }, (_, i) => i + 1);
  const title = settings.title ?? fb("TableSection.title");
  const heads = cols.some(n => settings[`h${n}`]);
  const beside = settings.layout === "beside" && Boolean(title);
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-16 px-6 mx-auto ${mw(settings, beside ? "max-w-6xl" : "max-w-3xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <div className={beside ? "fm-faq-cols" : undefined}>
          {title && <h2 id={titleId} className={beside ? "fm-plain-head" : `text-3xl tracking-tight mb-6 ${aClass(settings)}`} style={hStyle(settings)} data-theme-field="title">{title}</h2>}
          <div className="fm-table-side"><div className="fm-table-wrap" data-look={settings.look || "lines"} tabIndex={0} role="group" aria-labelledby={title ? titleId : undefined}>
            <table className="fm-table" style={bStyle(settings)}>
              {heads && <thead><tr>{cols.map(n => <th key={n} scope="col" data-theme-field={`h${n}`}>{settings[`h${n}`]}</th>)}</tr></thead>}
              <tbody>{rows.map((row: any, i: number) => <tr key={row.id || i} {...blockEditAttrs(row, i)}>
                {cols.map(n => n === 1 && settings.boldFirst !== false
                  ? <th key={n} scope="row" data-theme-field="c1">{row.c1}</th> : <td key={n} data-theme-field={`c${n}`}>{row[`c${n}`]}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
          {settings.note && <p className="mt-4 text-sm leading-relaxed fm-muted" style={bStyle(settings)} data-theme-field="note">{settings.note}</p>}
          </div></div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// IMAGE COLLAGE — mosaic (first picture large), staggered row or even strip.
export function ImageCollageSection({ settings, enableAnimations }: any) {
  const sc = useSectionCopy();
  const items = sampleInPreview(visibleBlocks(settings.items || settings.blocks || []), [{ imageUrl: "", caption: "Add pictures as blocks" }, { imageUrl: "" }, { imageUrl: "" }]).slice(0, settings.layout === "tiles" ? 12 : 6);
  const layout = settings.layout || "mosaic";
  const gap = Math.max(0, Math.min(48, settings.gap ?? 12));
  const id = `collage-${settings.__sectionId || "section"}`;
  if (!items.length) return null;
  const cell = (idx: number) => layout === "mosaic" && idx === 0 ? "md:col-span-2 md:row-span-2" : "";
  // "Tiles" (23 December 2026): photos and plain colour tiles with big words, edge to edge with no gaps, the whole tile a
  // link. A tile with a photo shows its name on a small label; one without shows its words large. CSS `.fm-tiles*`.
  if (layout === "tiles") {
    const lead = items.findIndex((item: any) => !item.imageUrl && item.title);
    return (
      <section className={`fm-tiles-wrap${settings.pageTop || settings.joinAbove ? " fm-tiles-top" : ""}`} style={bgStyle(settings)}>
        {settings.title && <h2 className="fm-plain-head fm-tiles-head" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
        <div className="fm-tiles" data-studio-spacing="" style={{ gap, ...spacingStyle(settings) }}>
          {items.map((item: any, idx: number) => {
            const Title: any = settings.pageTop && idx === lead ? "h1" : settings.title ? "h3" : "h2";
            const inside = item.imageUrl ? (
              <>
                <StyledImage src={item.imageUrl} alt={item.alt || ""} settings={item} fieldKey="imageUrl" sizes={item.size === "big" || item.size === "wide" ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"} loading={settings.pageTop ? "eager" : "lazy"} decoding="async" />
                {item.title && <span className="fm-tile-name" data-theme-field="title">{item.title}</span>}
              </>
            ) : (
              <span className="fm-tile-words" style={{ background: item.tileColor || "var(--block)", color: item.tileTextColor || "var(--block-words, #fff)" }}>
                {item.title && <Title className="fm-tile-title" data-theme-field="title">{lines(item.title)}</Title>}
                {item.caption && <span className="fm-tile-link" data-theme-field="caption">{item.caption}</span>}
              </span>
            );
            const cls = `fm-tile fm-tile-${["big", "wide", "tall"].includes(item.size) ? item.size : "one"}`;
            return item.linkUrl
              ? <a key={item.id || idx} {...blockEditAttrs(item, idx)} href={siteHref(item.linkUrl)} className={cls}>{inside}</a>
              : <div key={item.id || idx} {...blockEditAttrs(item, idx)} className={cls}>{inside}</div>;
          })}
        </div>
      </section>
    );
  }
  // "Joined" (24 December 2026): photos that touch, from edge to edge, each with a large word on it and the whole photo a
  // link. One photo fills the width. CSS `.fm-joined*` (styles/page-parts.css).
  if (layout === "joined") {
    const size = (value: unknown, fallback: number, min: number, max: number) => `${Math.max(min, Math.min(max, Number(value) || fallback))}px`;
    // "Under the photo" (25 December 2026): the photo's words at reading size below it, with a line and a link.
    const under = settings.wordsAt === "under";
    // "photosLayout: lead": the first photo across the whole row, the next two under it, one narrow and one wide.
    // "photosInside": the photos keep the page's margins instead of touching the screen's edges.
    const lead = settings.photosLayout === "lead" && items.length > 1, inset = settings.photosInside === true;
    return (
      <section style={bgStyle(settings)}>
        <div data-studio-spacing="" className={`fm-joined-wrap${inset ? " fm-joined-inset" : ""}`} style={spacingStyle(settings)}>
          {settings.title && <h2 className="fm-joined-head" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          <div className={`fm-joined${lead ? " fm-joined-lead" : ""}${settings.wordsAt === "bottom" ? " fm-joined-low" : ""}`} style={{ gap, "--fm-joined-cols": Math.min(items.length, 4), "--fm-joined-h": size(settings.photoHeight, 760, 240, 1200), "--fm-joined-h-phone": size(settings.photoHeightPhone, 520, 200, 900), "--fm-joined-word": size(settings.wordSize, 64, 16, 160) } as any}>
            {items.map((item: any, idx: number) => {
              const inside = (
                <>
                  {item.imageUrl && <div className="absolute inset-0"><StyledImage src={item.imageUrl} alt={item.alt || ""} settings={item} fieldKey="imageUrl" sizes={`(min-width: 768px) ${lead ? (idx % 3 ? 66 : 100) : Math.round(100 / Math.min(items.length, 4))}vw, 100vw`} loading="lazy" decoding="async" /></div>}
                  {item.title && !under && <span className="fm-joined-name" style={item.tileTextColor ? { color: item.tileTextColor } : undefined} data-theme-field="title">{lines(item.title)}</span>}
                </>
              );
              if (under) return (
                <figure key={item.id || idx} {...blockEditAttrs(item, idx)} className="fm-joined-item">
                  <div className="fm-joined-photo">{inside}</div>
                  {(item.title || item.caption || item.linkText) && <figcaption className="fm-joined-cap">
                    {item.title && <h3 className="fm-joined-cap-title" data-theme-field="title">{item.title}</h3>}
                    {(item.caption || item.linkText) && <p>
                      {item.caption && <span data-theme-field="caption">{item.caption}</span>}{item.caption && item.linkText && " "}
                      {item.linkText && <a href={siteHref(item.linkUrl)} data-theme-field="linkText">{item.linkText}</a>}
                    </p>}
                  </figcaption>}
                </figure>
              );
              return item.linkUrl
                ? <a key={item.id || idx} {...blockEditAttrs(item, idx)} href={siteHref(item.linkUrl)} aria-label={item.title ? undefined : item.alt || undefined} className="fm-joined-photo">{inside}</a>
                : <div key={item.id || idx} {...blockEditAttrs(item, idx)} className="fm-joined-photo">{inside}</div>;
            })}
          </div>
        </div>
      </section>
    );
  }
  // "Opening" (Commission's Walnut Portfolio, 2 December 2026): the small line, a large centred headline and up to two
  // buttons, over a row of photos that sit on one line at different heights (every second one taller). On phones only
  // the first tall photo shows, above the words. CSS `.fm-cl-open*`.
  if (layout === "opening") {
    return (
      <section className="fm-cl-open" style={bgStyle(settings)}>
        <div className={`fm-cl-open-in mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-cl-open-words">
            {settings.eyebrow && <p className="fm-cl-open-eyebrow" data-theme-field="eyebrow">{settings.eyebrow}</p>}
            <h1 className="fm-cl-open-title" style={hStyle(settings)} data-theme-field="title">{lines(settings.title ?? fb("ImageCollageSection.title"))}</h1>
            {settings.body && <p className="fm-cl-open-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
            {(settings.ctaText || settings.secondaryCtaText) && (
              <div className="fm-cl-open-btns">
                {settings.ctaText && <a href={siteHref(settings.ctaUrl)} className="fm-cl-open-btn" {...btnP(settings)}><span data-theme-field="ctaText">{settings.ctaText}</span></a>}
                {settings.secondaryCtaText && <a href={siteHref(settings.secondaryCtaUrl)} className="fm-cl-open-btn2" style={btnShape(settings)}><span data-theme-field="secondaryCtaText">{settings.secondaryCtaText}</span></a>}
              </div>
            )}
          </div>
          <div className="fm-cl-open-row" style={{ gap }}>
            {items.map((item: any, idx: number) => (
              <figure key={item.id || idx} {...blockEditAttrs(item, idx)} className="fm-cl-open-photo">
                {item.imageUrl && <StyledImage src={item.imageUrl} alt={item.alt || ""} settings={item} fieldKey="imageUrl" sizes="(min-width: 768px) 28vw, 100vw" loading={idx < 2 ? "eager" : "lazy"} decoding="async" />}
              </figure>
            ))}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <style>{`
        .${id} { display: grid; gap: ${gap}px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        @media (min-width: 768px) { .${id} { grid-template-columns: repeat(${layout === "mosaic" ? 4 : Math.min(items.length, 5)}, minmax(0, 1fr)); } }
        ${layout === "stagger" ? `@media (min-width: 768px) { .${id} > :nth-child(even) { margin-top: ${gap * 4}px; } }` : ""}
      `}</style>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {settings.title && <h2 className="mb-8 text-3xl tracking-tight uppercase" style={hStyle(settings)} data-theme-field="title">{settings.title}</h2>}
          <div className={id}>
            {items.map((item: any, idx: number) => {
              const picture = (
                <div className={`overflow-hidden bg-white/5 ${layout === "mosaic" && idx === 0 ? "aspect-square" : layout === "strip" ? "aspect-[3/4]" : "aspect-[4/5]"}`}>
                  {item.imageUrl
                    ? <StyledImage src={item.imageUrl} alt={item.alt || ""} settings={item} fieldKey="imageUrl" sizes="(min-width: 768px) 33vw, 50vw" loading="lazy" decoding="async" />
                    : item.title ? <span className="fm-tile-words h-full" style={{ background: item.tileColor || "var(--block)", color: item.tileTextColor || "var(--block-words, #fff)" }}><span className="fm-tile-title" data-theme-field="title">{lines(item.title)}</span></span>
                    : <div className="w-full h-full grid place-items-center text-xs fm-muted">{inStudioPreview() ? sc("sectionNoImage") : null}</div>}
                </div>
              );
              return (
                <figure key={item.id || idx} {...blockEditAttrs(item, idx)} className={cell(idx)}>
                  {item.linkUrl ? <a href={siteHref(item.linkUrl)} className="block">{picture}</a> : picture}
                  {settings.showCaptions !== false && item.caption && <figcaption className="mt-2 text-xs fm-muted" data-theme-field="caption">{item.caption}</figcaption>}
                </figure>
              );
            })}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}

// PROMO STRIP — slim line of text with a link, made for the "Under the header" group.
const PROMO_SIZES: Record<string, string> = { xs: "text-[10px]", sm: "text-xs", md: "text-sm" };
export function PromoStripSection({ settings }: any) {
  const text = settings.text ?? fb("PromoStripSection.text");
  if (!text && !settings.linkText) return null;
  const justify = settings.align === "left" ? "justify-start text-left" : settings.align === "right" ? "justify-end text-right" : "justify-center text-center";
  return (
    <section style={bgStyle(settings)}>
      <div className={`px-6 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-bold uppercase tracking-[0.2em] ${PROMO_SIZES[settings.size] || PROMO_SIZES.sm} ${justify}`} data-studio-spacing="" style={{ ...bStyle(settings), ...spacingStyle(settings) }}>
        {text && <span data-theme-field="text">{text}</span>}
        {settings.linkText && <a href={siteHref(settings.linkUrl || "/?catalog=true")} className="underline underline-offset-4" data-theme-field="linkText">{settings.linkText}</a>}
      </div>
    </section>
  );
}

// NEWSLETTER SIGN-UP (POP-UP) — picture + invitation + a real email sign-up, made for the Pop-up group.
export function NewsletterPopupSection({ settings, enableAnimations }: any) {
  const word = (key: string) => settings[key] ?? fb(`NewsletterPopupSection.${key}`);
  const design = useSectionDesign();
  return (
    <section style={bgStyle(settings)}>
      <div className={`grid ${settings.imageUrl ? "md:grid-cols-2" : ""}`}>
        {settings.imageUrl && (
          <div className="min-h-[200px] overflow-hidden">
            <StyledImage src={settings.imageUrl} alt={settings.imageAlt || ""} settings={settings} fieldKey="imageUrl" sizes="(min-width: 768px) 280px, 100vw" loading="lazy" decoding="async" />
          </div>
        )}
        <div className="p-8 md:p-10 space-y-5" data-studio-spacing="" style={spacingStyle(settings)}>
          <AnimationContainer enabled={enableAnimations}>
            <div className="space-y-3">
              {settings.eyebrow && <p className="text-[10px] tracking-[0.3em] font-bold uppercase" style={{ color: "var(--accent, #e8402a)" }} data-theme-field="eyebrow">{settings.eyebrow}</p>}
              <h2 className="text-3xl font-bold uppercase leading-none" style={hStyle(settings)} data-theme-field="title">{word("title")}</h2>
              <WelcomeLine design={design} style={bStyle(settings)} />
              <p className="text-sm leading-relaxed fm-muted" style={bStyle(settings)} data-theme-field="description">{word("description")}</p>
            </div>
            <div className="mt-5 space-y-3">
              <NewsletterForm settings={settings} type="NewsletterPopupSection" source="website-popup" />
              {settings.smallPrint && <p className="text-[10px] tracking-widest fm-muted" data-theme-field="smallPrint">{settings.smallPrint}</p>}
            </div>
          </AnimationContainer>
        </div>
      </div>
    </section>
  );
}

// STICKY ADD-TO-BAG — on a book page, a bar fixed to the bottom once the buy box (.fm-pdp-card) scrolls out of view.
export function StickyAddToBagSection({ settings }: any) {
  const { book } = useSectionPage();
  const { addToCart } = useCart();
  const { formatBookPrice } = useCurrency();
  const preview = inStudioPreview();
  const [show, setShow] = useState(preview);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (preview || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const card = document.querySelector(".fm-pdp-card");
    if (!card) return;
    const io = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(card);
    return () => io.disconnect();
  }, [preview, book?.id]);
  if (!book) return null;
  const word = (key: string) => settings[key] ?? fb(`StickyAddToBagSection.${key}`);
  // Only a plain book (one way to buy it, no add-ons, not a pre-order) is added straight from the bar;
  // anything with choices sends the shopper back to the buy box, which handles them.
  const variants = Array.isArray(book.variants) ? book.variants : [];
  const quick = quickAddChoice(book);
  const needsChoice = variants.length > 1 || (Array.isArray(book.addOns) && book.addOns.length > 0) || book.preorder === true || book.comingSoon === true || book.productType === "giftCard";
  const soldOut = !needsChoice && !quick.inStock;
  const photo = smallPhotoUrl(book.photos?.[0], 96);
  const act = () => {
    if (needsChoice) { document.querySelector(".fm-pdp-card")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (addToCart(book, quick.variant)) { setAdded(true); window.setTimeout(() => setAdded(false), 2500); }
  };
  return (
    <section aria-label={book.title} className={settings.showOnPhonesOnly ? "lg:hidden" : ""}>
      <div
        ref={show ? roomForBar : undefined}
        className={`fm-stick-bar fixed inset-x-0 bottom-0 z-40 border-t border-white/10 transition-transform duration-300 ${show ? "translate-y-0" : "translate-y-full"}`}
        style={{ background: "var(--bg-color, Canvas)", ...bgStyle(settings) }}
        aria-hidden={!show || undefined}
      >
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-3" data-studio-spacing="" style={spacingStyle(settings)}>
          {photo && <img loading="lazy" src={photo} alt="" className="h-12 w-9 object-cover" decoding="async" />}
          <div className="min-w-0 flex-1">
            <p className="fm-card-title truncate text-sm font-bold" style={hStyle(settings)}>{book.title}</p>
            {settings.showPrice !== false && <p className="fm-card-price-wrap text-xs fm-muted"><span className="fm-card-price">{formatBookPrice(book)}</span></p>}
          </div>
          <button
            type="button"
            tabIndex={show ? 0 : -1}
            disabled={soldOut}
            onClick={act}
            className="px-6 py-3 text-[10px] font-bold tracking-[0.2em] uppercase disabled:opacity-50"
            {...btnP(settings, { backgroundColor: settings.accentColor || "var(--btn-bg, #e8402a)", color: "var(--btn-text, #100f0d)", ...btnS(settings) })}
          >
            {soldOut ? <span data-theme-field="soldOutText">{word("soldOutText")}</span> : needsChoice ? <span data-theme-field="optionsText">{word("optionsText")}</span> : <span data-theme-field="ctaText">{word("ctaText")}</span>}
          </button>
          <span role="status" className="sr-only">{added ? word("addedText") : ""}</span>
        </div>
      </div>
    </section>
  );
}

// ──────────────────────────────
// SHOPPABLE PHOTO AND LOOKBOOK (round three, phase 5)
// ──────────────────────────────

/** One dot on a shoppable photo: a product and where it sits, as a share of the photo's width and height. */
type ShopDot = { book: any; x: number; y: number; /** Which dot this is in the design, so the designer can move it by hand. */ place?: string };

const clampPct = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(4, Math.min(96, n)) : fallback;
};

/** A dot's product: the one picked, else (left blank) the shop's next product, so a new section shows something. */
function dotBook(books: any[], slug: unknown, index: number): any {
  if (typeof slug === "string" && slug.trim()) return pickBook(books, { productSlug: slug.trim() }) || null;
  const list = selectBooks(books, {});
  return list.length ? list[index % list.length] : null;
}

const LOOK_COLUMNS: Record<number, string> = { 2: "", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" };
const SHOP_ASPECTS: Record<string, string> = { portrait: "aspect-[4/5]", square: "aspect-square", landscape: "aspect-[3/2]", wide: "aspect-[16/9]" };

/** The small product card a dot opens: photo, name, price, Add to bag (or the product page when it has choices). */
function ShopDotCard({ book, settings, type, onProductClick, onClose }: { book: any; settings: any; type: string; onProductClick?: (b: any) => void; onClose: () => void }) {
  const { addToCart } = useCart();
  const { formatBookPrice } = useCurrency();
  const sc = useSectionCopy();
  const [added, setAdded] = useState(false);
  const word = (key: string) => settings[key] ?? fb(`${type}.${key}`);
  const variants = Array.isArray(book.variants) ? book.variants : [];
  const quick = quickAddChoice(book);
  const needsChoice = variants.length > 1 || (Array.isArray(book.addOns) && book.addOns.length > 0) || book.preorder === true || book.productType === "giftCard";
  const viewOnly = notForSale(book) || needsChoice;
  const soldOut = !viewOnly && !quick.inStock;
  const photo = smallPhotoUrl(book.photos?.[0], 160);
  const add = () => {
    if (viewOnly) { onProductClick?.(book); return; }
    if (addToCart(book, quick.variant)) { setAdded(true); window.setTimeout(() => setAdded(false), 2500); }
  };
  return (
    <div className="fm-card fm-shop-dot-card flex gap-3 p-3 text-left shadow-lg" style={{ background: "var(--surface, var(--bg-color, Canvas))", color: "var(--text-color, CanvasText)", borderRadius: "var(--rp-card-radius, 10px)", border: "1px solid rgba(var(--fg-rgb, 0, 0, 0), 0.12)" }}>
      <button type="button" className="h-20 w-16 shrink-0 overflow-hidden" onClick={() => onProductClick?.(book)} aria-label={sc("sectionViewBook", { title: book.title })}>
        {photo ? <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <NoPhoto />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="fm-card-title text-sm font-bold leading-snug" style={hStyle(settings)}>{book.title}</p>
        {settings.showPrices !== false && <p className="fm-card-price-wrap mt-0.5 text-xs fm-muted"><span className="fm-card-price">{formatBookPrice(book)}</span></p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <button type="button" disabled={soldOut} onClick={add}
            className="min-h-[36px] px-3 text-[11px] font-bold tracking-[0.12em] uppercase disabled:opacity-50"
            {...btnP(settings, { backgroundColor: "var(--btn-bg, #111111)", color: "var(--btn-text, #ffffff)", ...btnS(settings) })}>
            {soldOut ? <span data-theme-field="soldOutText">{word("soldOutText")}</span> : viewOnly ? <span data-theme-field="viewText">{word("viewText")}</span> : <span data-theme-field="addText">{word("addText")}</span>}
          </button>
          <button type="button" className="min-h-[36px] text-[11px] underline underline-offset-4" onClick={onClose}><span data-theme-field="closeText">{word("closeText")}</span></button>
        </div>
        <span role="status" className="sr-only">{added ? word("addedText") : ""}</span>
      </div>
    </div>
  );
}

/** A photo with dots on it. Each dot opens its product's card beside it (below the photo on phones). */
function ShoppableFrame({ image, alt, dots, aspect, settings, type, onProductClick, fieldKey, lead }: {
  image: string; alt: string; dots: ShopDot[]; aspect?: string; settings: any; type: string; onProductClick?: (b: any) => void; fieldKey?: string; lead?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const cardId = useId();
  const sc = useSectionCopy();
  const shown = open !== null ? dots[open] : null;
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open !== null) { e.stopPropagation(); setOpen(null); } }}>
      <div className={`relative overflow-hidden ${SHOP_ASPECTS[aspect || ""] || SHOP_ASPECTS.portrait}`} style={{ borderRadius: "var(--rp-card-radius, 0px)" }}>
        {fieldKey ? <StyledImage src={image} alt={alt} settings={settings} fieldKey={fieldKey} {...(lead ? { loading: "eager", fetchPriority: "high", sizes: "100vw" } as const : { loading: "lazy" } as const)} decoding="async" />
          : <img src={image} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
        {dots.map((d, i) => (
          <button key={i} type="button" data-shop-dot={i + 1} data-dot={d.place || undefined}
            className="fm-shop-dot absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            aria-expanded={open === i} aria-controls={open === i ? cardId : undefined}
            aria-label={sc("sectionViewBook", { title: d.book.title })}
            onClick={() => setOpen(open === i ? null : i)}>
            <span aria-hidden="true" className="block h-5 w-5 rounded-full transition-transform"
              style={{ background: "var(--btn-bg, #111111)", boxShadow: "0 0 0 4px rgba(var(--surface-rgb, 255, 255, 255), 0.8)", transform: open === i ? "scale(1.25)" : undefined }} />
          </button>
        ))}
      </div>
      {shown && (
        <div id={cardId} role="group" aria-label={shown.book.title}
          className="fm-shop-dot-pop relative z-10 mt-3 w-full md:absolute md:mt-0 md:w-72"
          style={{ ["--dot-x" as any]: `${shown.x}%`, ["--dot-y" as any]: `${shown.y}%` }}
          data-side={shown.x > 55 ? "left" : "right"}>
          <ShopDotCard book={shown.book} settings={settings} type={type} onProductClick={onProductClick} onClose={() => setOpen(null)} />
        </div>
      )}
    </div>
  );
}

/** Shoppable photo: one big photo with dots on the products in it; words beside it or above it. */
export function ShoppablePhotoSection({ settings, books, onProductClick, enableAnimations }: any) {
  const design = useSectionDesign();
  const { formatBookPrice } = useCurrency();
  const sc = useSectionCopy();
  const raw = settings.items || settings.blocks;
  const blocks: any[] = Array.isArray(raw) ? raw : [];
  const dots: ShopDot[] = blocks.map((b, i) => ({ book: dotBook(books || [], b?.productSlug, i), x: clampPct(b?.x, 30 + i * 20), y: clampPct(b?.y, 40 + (i % 2) * 20), place: b?.id && `${b.id}:x` }))
    .filter((d) => d.book);
  // No photo yet: Studio's preview shows the shop's stand-in picture so the dots can be placed; shoppers see nothing.
  const image = settings.imageUrl || (inStudioPreview() ? placeholderImage(design) : "");
  if (!image) return null;
  const side = settings.layout === "words-left" || settings.layout === "words-right";
  const title = settings.title ?? fb("ShoppablePhotoSection.title");
  // Opening a home page, its title is the page's one main heading, and the photo starts right under the header.
  const lead = settings.__mainHeading === true;
  const Title = lead ? "h1" : "h2";
  const words = (title || settings.body) ? (
    <div className={side ? "space-y-4" : lead ? "fm-shop-lead-words" : "mb-8 max-w-2xl space-y-3"}>
      {title && <Title className="text-3xl md:text-4xl tracking-tight" style={hStyle(settings)} data-theme-field="title">{title}</Title>}
      {settings.body && <p className="fm-muted leading-relaxed" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
      {settings.__button?.text && <a className="fm-scene-btn store-btn-primary" href={settings.__button.url}>{settings.__button.text}</a>}
    </div>
  ) : null;
  const frame = <ShoppableFrame image={image} alt={settings.imageAlt || ""} dots={dots} aspect={settings.aspect} settings={settings} type="ShoppablePhotoSection" lead={lead} onProductClick={onProductClick} fieldKey={settings.imageUrl ? "imageUrl" : undefined} />;
  // "Picture across the page" (29 December 2026): the words on the picture or under it, what it holds named beneath (RoomScene.tsx).
  if (settings.layout === "scene") return (
    <RoomScene design={design} settings={{ ...settings, title }} dots={dots.map((d) => ({ ...d, place: d.place || undefined }))} Title={Title} headStyle={hStyle(settings)} bodyStyle={bStyle(settings)} background={bgStyle(settings)} spacing={spacingStyle(settings)}
      hrefOf={productCardHref} onOpen={(book) => onProductClick?.(book)} follow={followInPage} viewLabel={(name) => sc("sectionViewBook", { title: name })}
      picture={settings.imageUrl ? <StyledImage src={image} alt={settings.imageAlt || ""} settings={settings} fieldKey="imageUrl" loading={lead ? "eager" : "lazy"} fetchPriority={lead ? "high" : undefined} sizes="(min-width: 768px) 100vw, 260vw" decoding="async" /> : <img src={image} alt="" className="h-full w-full object-cover" />} />
  );
  // "Photo and its products" (24 December 2026): the photo fills one half of the screen, and everything marked on it stands
  // beside it with its own photo, name and price. CSS `.fm-shop-look*`.
  if (settings.layout === "products") {
    const worn = dots.filter((d, i) => dots.findIndex((o) => o.book.id === d.book.id) === i);
    return (
      <section style={bgStyle(settings)}>
        <div className="fm-shop-look" data-studio-spacing="" style={spacingStyle(settings)}>
          <div className="fm-shop-look-photo">{frame}</div>
          <div className="fm-shop-look-side">
            {title && <Title className="fm-plain-head" style={hStyle(settings)} data-theme-field="title">{title}</Title>}
            {settings.body && <p className="fm-muted leading-relaxed" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
            <ul className="fm-shop-look-items">
              {worn.map(({ book }) => (
                <li key={book.id}>
                  <a href={productCardHref(book)} onClick={(e) => followInPage(e, () => onProductClick?.(book))}>
                    <span className="fm-shop-look-thumb">{book.photos?.[0]?.url && <img src={book.photos[0].url} {...photoSrcSet(book.photos[0], "(min-width: 768px) 25vw, 50vw")} alt="" loading="lazy" decoding="async" />}</span>
                    <span className="fm-shop-look-name">{book.title}</span>
                    {settings.showPrices !== false && <span className="fm-shop-look-price" translate="no">{formatBookPrice(book)}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section style={bgStyle(settings)}>
      <div className={`${lead && !side ? "fm-shop-lead" : "py-20 px-6"} mx-auto ${mw(settings, "max-w-6xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {side ? (
            <div className={`grid gap-10 md:grid-cols-[2fr_3fr] items-center ${settings.layout === "words-right" ? "md:[&>*:first-child]:order-2 md:grid-cols-[3fr_2fr]" : ""}`}>
              {words}{frame}
            </div>
          ) : <>{words}{frame}</>}
        </AnimationContainer>
      </div>
    </section>
  );
}

/**
 * Build a box (Larder's Berry Market, 30 November 2026): numbered steps, each a row of products from one shop category with
 * Add to box and Remove. Picks go into the bag as normal items, so "Your box" is the bag's lines from these steps, and the
 * last step (a morning, delivery or pick-up) is checkout's own choice: Next goes to checkout. Every price is display only.
 * On phones the box becomes a bar pinned to the bottom of the section while it is on screen.
 */
/** A product's short line in Build a box: its subtitle, else the first sentence of its description (words only). */
function boxLine(book: any): string {
  if (book?.subtitle) return String(book.subtitle);
  const text = String(book?.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const first = text.split(/(?<=[.!?])\s/)[0] || "";
  return first.length > 90 ? "" : first;
}

/**
 * How far the whole bag is from free delivery, by the same rules as the bag's own bar (Settings › Shipping's free-delivery
 * amount, or a free-shipping offer anyone gets), so the box never promises what checkout won't give. null = no rule.
 */
function useFreeDeliveryLeft(cart: any[], books: any[], on: boolean): number | null {
  const [profiles, setProfiles] = useState<any[] | null>(null);
  const [offers, setOffers] = useState<any[] | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    loadShippingProfiles().then((p) => { if (live) setProfiles(p); });
    if (!inEditorPreview()) loadAutomaticOffers().then((o) => { if (live) setOffers(o); });
    return () => { live = false; };
  }, [on]);
  if (!on || !cart?.length) return null;
  const items = catalogFulfillmentItems(cart, new Map((books || []).map((b: any) => [b.id, b])));
  if (items && !items.some((i) => i.physical)) return null;
  const threshold = bestFreeShipThreshold(bagFreeShipThreshold(profiles, true), offerFreeShipThreshold(offers));
  if (threshold == null) return null;
  const bagTotal = cart.reduce((n: number, l: any) => n + (l.price || 0) * (l.quantity || 0), 0);
  return Math.max(0, threshold - shippableBagTotal(items, bagTotal));
}

export function BuildBoxSection({ settings, books, onProductClick, enableAnimations }: any) {
  const design = useSectionDesign();
  const { cart, addToCart, removeFromCart } = useCart();
  const { formatBookPrice, formatPrice } = useCurrency();
  const raw = settings.items || settings.blocks;
  const steps = visibleBlocks(Array.isArray(raw) ? raw : []);
  const word = (key: string) => settings[key] ?? fb(`BuildBoxSection.${key}`);
  const lists = steps.map((step: any) => selectBooks(books || [], { ...sectionBookQuery({ productSource: step.productCategory ? "category" : "all", productCategory: step.productCategory, productSort: step.productSort }, design?.categories) })
    .slice(0, Math.max(1, Math.min(12, Number(step.productLimit) || 4))));
  const ids = new Set(lists.flat().map((b: any) => b.id));
  const lines = (cart || []).filter((l: any) => ids.has(l.id));
  const count = lines.reduce((n: number, l: any) => n + (l.quantity || 0), 0);
  const total = lines.reduce((n: number, l: any) => n + (l.price || 0) * (l.quantity || 0), 0);
  const inBox = (book: any) => lines.some((l: any) => l.id === book.id);
  const freeLeft = useFreeDeliveryLeft(cart || [], books || [], settings.showFreeDelivery !== false);
  const freeLine = freeLeft == null || !count ? "" : freeLeft > 0 ? `${formatPrice(freeLeft)} ${word("freeAwayText")}` : word("freeDoneText");
  const takeOut = (book: any) => { for (const l of lines.filter((x: any) => x.id === book.id)) removeFromCart(l.lineKey || l.id, l.lineKey ? undefined : l.variantId); };
  const firstOpen = lists.findIndex((list: any[]) => !list.some(inBox));
  const current = firstOpen === -1 ? steps.length : firstOpen;
  const checkout = siteHref("/checkout");
  const anchor = (i: number) => `box-step-${settings.__sectionId || "section"}-${i + 1}`;
  const photo = settings.imageUrl || "";
  const cols = Math.max(2, Math.min(4, Number(settings.columns) || 3));
  const gridId = `fm-box-grid-${settings.__sectionId || "section"}`;
  const stepCols = (step: any) => Math.max(2, Math.min(4, Number(step?.columns) || cols));
  const pill = (state: "done" | "now" | "next", n: number, label: string, short: string, href?: string) => (
    <a href={href} className="fm-box-step" data-state={state} aria-current={state === "now" ? "step" : undefined}>
      <span className="fm-box-step-n" aria-hidden="true">{state === "done" ? "✓" : n}</span>
      <span className="max-md:hidden">{label}</span><span className="md:hidden">{short || label}</span>
    </a>
  );
  const nextButton = (cls: string) => (
    <a href={count ? checkout : undefined} aria-disabled={count ? undefined : true} className={`fm-box-next ${cls}`} data-theme-field="nextText">{word("nextText")}</a>
  );
  return (
    <section style={bgStyle(settings)} className="fm-box">
      <style>{`.${gridId}{grid-template-columns:repeat(2,minmax(0,1fr));}${steps.map((step: any, i: number) => `@media (min-width:1024px){.${gridId}-${i}{grid-template-columns:repeat(${stepCols(step)},minmax(0,1fr));}}`).join("")}`}</style>
      <div className={`py-16 px-6 mx-auto ${mw(settings)}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          <h1 className="fm-box-title" style={hStyle(settings)} data-theme-field="title">{word("title")}</h1>
          {settings.body && <p className="mt-3 fm-muted max-w-2xl" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          <nav className="mt-7 flex flex-wrap items-center gap-2 md:gap-3" aria-label={word("stepsLabel")}>
            {steps.map((step: any, i: number) => (
              <span key={step.id || i} className="contents">
                {pill(i < current && lists[i].some(inBox) ? "done" : i === current ? "now" : "next", i + 1, step.label || "", step.shortLabel || "", `#${anchor(i)}`)}
                <span aria-hidden="true" className="fm-box-step-line max-md:hidden" />
              </span>
            ))}
            {pill(current >= steps.length ? "now" : "next", steps.length + 1, word("lastStepLabel"), word("lastStepShort"), count ? checkout : undefined)}
          </nav>
        </AnimationContainer>
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <div className="space-y-14 min-w-0">
            {steps.map((step: any, i: number) => (
              <div key={step.id || i} id={anchor(i)} {...blockEditAttrs(step, i)} className="scroll-mt-28">
                {step.title && <h2 className="fm-box-heading" style={hStyle(settings)}>{step.title}</h2>}
                {step.body && <p className="mt-2 fm-muted" style={bStyle(settings)}>{step.body}</p>}
                <div className={`${gridId} ${gridId}-${i} mt-6 grid gap-3 md:gap-5`} data-cols={stepCols(step)}>
                  {lists[i].map((book: any) => {
                    const quick = quickAddChoice(book);
                    const chosen = inBox(book);
                    const soldOut = !quick.inStock || quick.comingSoon;
                    // Choices, extras, pre-orders, gift cards and examples open the product page instead (as on a shoppable photo).
                    const needsChoice = notForSale(book) || (Array.isArray(book.variants) && book.variants.length > 1) || (Array.isArray(book.addOns) && book.addOns.length > 0) || book.preorder === true || book.productType === "giftCard";
                    return (
                      <div key={book.id} className="fm-card fm-box-card relative" data-in-box={chosen ? "" : undefined}>
                        <a href={productCardHref(book)} aria-label={chosen ? `${book.title}, ${word("inBoxText")}` : book.title} onClick={(e) => followInPage(e, () => onProductClick?.(book))} className="block relative overflow-hidden" style={{ aspectRatio: "4 / 3" }}>
                          {book.photos?.[0]?.url ? (
                            <img src={book.photos[0].url} {...photoSrcSet(book.photos[0], gridPhotoSizes([{ from: 0, cols: 2 }, { from: 1024, cols: stepCols(step) + 1 }], { photo: book.photos[0], frame: "4 / 3" }))} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" style={framingStyle(book.photos[0])} />
                          ) : <NoPhoto title={book.title} />}
                          <PhotoToneDefs photo={book.photos?.[0]} />
                          {/* The photo link's name says it is in the box too, so the words a shopper sees are the words read aloud. */}
                          {chosen && <span className="fm-box-badge"><span aria-hidden="true">{"✓ "}</span>{word("inBoxText")}</span>}
                        </a>
                        <div className="p-3 md:p-4 flex flex-col gap-1 flex-1">
                          <div className="fm-box-meta flex items-baseline justify-between gap-2">
                            <h3 className="fm-card-title fm-box-name min-w-0">{book.title}</h3>
                            {settings.showPrices !== false && <span className="fm-card-price-wrap fm-box-price whitespace-nowrap" translate="no"><span className="fm-card-price">{formatBookPrice(book)}</span></span>}
                          </div>
                          {settings.showDescriptions !== false && boxLine(book) && <p className="fm-box-desc fm-muted max-md:hidden">{boxLine(book)}</p>}
                          <div className="mt-auto pt-3">
                            {chosen ? (
                              <button type="button" className="fm-box-btn" data-kind="remove" onClick={() => takeOut(book)}>{word("removeText")}</button>
                            ) : needsChoice ? (
                              <a href={productCardHref(book)} onClick={(e) => followInPage(e, () => onProductClick?.(book))} className="fm-box-btn" data-kind="add">{word("viewText")}</a>
                            ) : (
                              <button type="button" className="fm-box-btn" data-kind="add" disabled={soldOut} onClick={() => { if (!addToCart(book, quick.variant, 1, { quiet: true })) { const message = word("failedText"); import("react-hot-toast").then((mod) => mod.default.error(message)).catch(() => {}); } }}>
                                {soldOut ? word("soldOutText") : word("addText")}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <aside className="fm-box-panel max-lg:hidden lg:sticky lg:top-28" aria-label={word("boxTitle")}>
            <h2 className="fm-box-heading" style={hStyle(settings)} data-theme-field="boxTitle">{word("boxTitle")}</h2>
            {photo && <img src={photo} alt={settings.imageAlt || ""} loading="lazy" decoding="async" className="mt-4 w-full aspect-[16/9] object-cover fm-box-photo" data-theme-field="imageUrl" />}
            {lines.length ? (
              <ul className="mt-4 space-y-2" translate="no">
                {lines.map((l: any) => (
                  <li key={l.lineKey || l.id} className="flex justify-between gap-3 text-sm"><span className="min-w-0">{l.title}{l.quantity > 1 ? ` × ${l.quantity}` : ""}</span><span className="whitespace-nowrap">{formatPrice(l.price * l.quantity)}</span></li>
                ))}
              </ul>
            ) : <p className="mt-4 text-sm fm-muted" data-theme-field="emptyText">{word("emptyText")}</p>}
            <div className="fm-box-total mt-4 pt-4 flex justify-between gap-3"><span data-theme-field="totalLabel">{word("totalLabel")}</span><span translate="no">{formatPrice(total)}</span></div>
            {freeLine && <p className="fm-box-free mt-3" data-free={freeLeft === 0 ? "" : undefined} data-theme-field="freeAwayText" translate="no">{freeLine}</p>}
            {nextButton("mt-4 w-full")}
            {settings.note && <p className="mt-3 text-xs text-center fm-muted" data-theme-field="note">{settings.note}</p>}
          </aside>
        </div>
      </div>
      <div className="fm-box-bar lg:hidden sticky bottom-0 z-[5] flex items-center justify-between gap-4 px-6 py-4" role="status">
        <div className="min-w-0">
          <p className="font-semibold">{word("boxTitle")}{count ? ` · ${count}` : ""}</p>
          <p className="text-xs opacity-80" translate="no">{count ? `${formatPrice(total)} ${word("soFarText")}${freeLine ? ` · ${freeLine}` : ""}` : word("emptyText")}</p>
        </div>
        {nextButton("shrink-0 px-6")}
      </div>
    </section>
  );
}

/** Lookbook: several shoppable photos in a row or a slider. A look without its own photo shows its product's. */
export function LookbookSection({ settings, books, onProductClick, enableAnimations }: any) {
  const design = useSectionDesign();
  const raw = settings.items || settings.blocks;
  const blocks: any[] = Array.isArray(raw) ? raw : [];
  const list = books || [];
  const looks = blocks.map((b, i) => {
    const dots: ShopDot[] = [
      { book: dotBook(list, b?.productSlug, i * 2), x: clampPct(b?.x, 45), y: clampPct(b?.y, 45), place: b?.id && `${b.id}:x` },
      ...(b?.secondProductSlug ? [{ book: dotBook(list, b.secondProductSlug, i * 2 + 1), x: clampPct(b?.secondX, 65), y: clampPct(b?.secondY, 70), place: b?.id && `${b.id}:secondX` }] : []),
    ].filter((d) => d.book);
    // No photo of its own: its product's photo, else the shop's stand-in picture (Style › placeholder image).
    const image = b?.imageUrl || smallPhotoUrl(dots[0]?.book?.photos?.[0], 900) || placeholderImage(design);
    return { image, alt: b?.imageAlt || (b?.imageUrl ? "" : dots[0]?.book?.title || ""), caption: b?.caption || "", dots };
  });
  if (!looks.length) return inStudioPreview() ? <section style={bgStyle(settings)}><p className="py-16 px-6 text-center text-sm fm-muted">Add looks to this lookbook, each with a photo and the products in it.</p></section> : null;
  const title = settings.title ?? fb("LookbookSection.title");
  const slider = settings.layout === "slider";
  const cols = Math.max(2, Math.min(4, Number(settings.columns) || 3));
  return (
    <section style={bgStyle(settings)}>
      <div className={`py-20 px-6 mx-auto ${mw(settings, "max-w-7xl")}`} data-studio-spacing="" style={spacingStyle(settings)}>
        <AnimationContainer enabled={enableAnimations}>
          {(title || settings.body) && <div className="mb-8 max-w-2xl space-y-3">
            {title && <h2 className="text-3xl md:text-4xl tracking-tight" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
            {settings.body && <p className="fm-muted leading-relaxed" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          </div>}
          <div className={slider ? "fm-lookbook-slider -mx-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-4" : `grid gap-6 sm:grid-cols-2 ${LOOK_COLUMNS[cols]}`}
            data-lookbook-layout={slider ? "slider" : "row"} tabIndex={slider ? 0 : undefined} aria-label={slider ? title || undefined : undefined}>
            {looks.map((l, i) => (
              <figure key={i} className={slider ? "w-[78%] shrink-0 snap-start sm:w-[44%] lg:w-[31%]" : "fm-lookbook-look"}>
                <ShoppableFrame image={l.image} alt={l.alt} dots={l.dots} aspect={settings.aspect} settings={settings} type="LookbookSection" onProductClick={onProductClick} />
                {l.caption && <figcaption className="mt-3 text-sm fm-muted" style={bStyle(settings)}>{l.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </AnimationContainer>
      </div>
    </section>
  );
}
