import { type CSSProperties, type ReactNode, type RefObject, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { CalendarDays, GraduationCap, Heart, HeartHandshake, Search, ShoppingCart, Ticket, User as UserIcon, X } from "lucide-react";
import { useCart } from "../../CartContext";
import { CurrencySelector, useCurrency } from "../../CurrencyContext";
import { activeLanguageFromPath, isBilingual, localizedPath, shopLanguageOf } from "./shopLanguage";
import { LogoMark } from "../../components/LogoMark";
import { StoreMenu } from "../../components/StoreMenu";
import { ThemeToggle } from "../../components/theme/ThemeToggle";
import { liveWishlistCount, useWishlist } from "../../lib/wishlist";
import { accountsEnabled } from "./customerAccounts";
import { layerDesign } from "./designModel";
import { catalogHeaderMaxWidth, contentMaxWidth, navLineProps, navLinkStyle, ownNavLinkStyle, pillRadius, useNavBelow, useNavFit } from "./headerNav";
import { PHONE_MAX } from "./breakpoints";
import { isLiveBook } from "./liveBook";
import { MobileStorefrontNav, PhoneHeaderMenu, phoneMenuInHeader } from "./MobileStorefrontNav";
import { NavDropdown, selectInPlace, type NavDropdownEntry } from "./NavDropdown";
import { headerLayout, MARKET_HEADER_CSS, RAIL_HEADER_CSS, SHELF_HEADER_CSS } from "./headerLayout";
import { bookingsLinkShown, useBookingsLead, useBookingsLive } from "./bookingsLive";
import { eventsLinkShown, useEventsLive } from "./eventsLive";
import { classesLinkShown, useClassesLive } from "./classesLive";
import { supportLinkShown, useGivingLive } from "./supportLive";
import { buildNavItems, childCategories, referenceNavCategories, splitNavigation, usesReferenceHeader, withShopLink, type NavItem } from "./navItems";
// Search loads the first time it opens (button, Ctrl/⌘+K or Studio's Search pop-over), not with every page.
const SearchOverlay = lazy(() => import("./SearchOverlay").then(m => ({ default: m.SearchOverlay })));
import { SecondaryStorefrontNav } from "./SecondaryStorefrontNav";
import { getPublishedBooks } from "./selectors";
import { getCopy } from "./storeCopy";
import { HOME_LINK_STATE } from "./homeLink";
import { useHeaderOffset } from "./headerOffset";
import { HEADER_REVEAL_CSS, useHeaderReveal } from "./headerReveal";
import { useStudioOverlay } from "./studioOverlay";
import { activeAnnouncements } from "./sectionGroups";
import { announcementCountdownOn, announcementCountdownText } from "./announcementCountdown";
import { announcementDismissOn, announcementSignature, useAnnouncementClosed, useCloseAnnouncement } from "./announcementDismiss";
import { elementScheme } from "./colorSchemes";
import { GroupSections } from "../../components/sectionRender";
import { PopupSections } from "./PopupSections";
import type { Book, Page } from "./types";

/*
 * The one storefront header (Studio 2.0 · 2.1). Every public page renders it — checkout keeps its own
 * minimal header. Two modes share one implementation (announcement bar, category bar, drop-downs,
 * icons, phone menu, publisher row, search pop-over):
 *   - "shop" (MainSite: home, catalog, collections): category links pick a category in place (they are still
 *     real /collections/<slug> links, so crawlers and Ctrl/⌘-click open the collection page), the logo
 *     returns Home, and the catalog's header options apply (masthead layout, logo alignment, sticker pills,
 *     transparent header, scrolling announcement, wishlist count, light/dark toggle).
 *   - "page" (product, custom pages, wishlist, account, tracking, 404): category links go to
 *     /collections/<slug> and the logo links home.
 * Every element id, class and Studio hook (data-studio-target / -label / -copy / -style-text,
 * data-section, data-hdr-fixed) is the one each surface rendered before the merge;
 * storeChrome.parity.test.tsx guards that.
 */

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
/** A category's own page (`/collections/<slug>`); shop-mode links carry it so crawlers reach every collection. */
const collectionPath = (name: string) => `/collections/${slugify(name)}`;

/** First product photo for each category name (lowercased), used when navDropdownLayout === "mega". */
function categoryImageMap(books: Book[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const b of books || []) {
    const url = (b as any)?.photos?.[0]?.url;
    if (!url) continue;
    for (const c of [...((b as any)?.categories || []), ...((b as any)?.genres || [])]) {
      const key = String(c || "").trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, url);
    }
  }
  return map;
}

// ── Sticker-pill navigation (navStyle: "stickers", shop mode) ────────────────────────────────────────
// Asymmetric radius, slight per-pill rotation, hover straighten + scale and a cycling active palette.
const STICKER_ROTATIONS = [-2, 1.5, 2, -1, 1, -1.5];
const STICKER_ACTIVE_COLORS = [
  { bg: "var(--accent, #e8402a)", text: "var(--on-accent, #ffffff)" },
  { bg: "var(--success, #34d399)", text: "var(--on-success, #04150f)" },
  { bg: "var(--warning, #f5b942)", text: "var(--on-accent, #2b1a05)" },
  { bg: "var(--danger, #fb7185)", text: "var(--on-accent, #2b0810)" },
];
const STICKER_PILL_CSS =
  ".fm-sticker-pill{transition:all .2s ease}.fm-sticker-pill:hover{transform:rotate(0deg) scale(1.08)!important;opacity:1!important}";

function stickerPillStyle(design: any, index: number, active = false): CSSProperties {
  const rotate = design?.navPillRotate === false ? 0 : STICKER_ROTATIONS[index % STICKER_ROTATIONS.length];
  const activeColors = design?.navPillActivePalette === false
    ? STICKER_ACTIVE_COLORS[0]
    : STICKER_ACTIVE_COLORS[index % STICKER_ACTIVE_COLORS.length];
  return {
    borderRadius: pillRadius(design?.navPillRadius),
    transform: `rotate(${rotate}deg)`,
    padding: "0.5rem 1.05rem",
    fontWeight: 700,
    ...(active ? { backgroundColor: activeColors.bg, color: activeColors.text, opacity: 1 } : {}),
  };
}

/** What the shop (MainSite) passes: its active canvas and the in-page category selection. */
export type ShopHeaderContext = {
  /** Tokens of the active canvas (`resolveMainDesign`). */
  surface: any;
  /** Home canvas tokens — its header-link switches apply while Home is showing. */
  hero: any;
  logoDesign: any;
  logoPosition: string;
  /** The shop's category list (objects), the selected one and how to select another. */
  categories: any[];
  activeCategory: any;
  onPickCategory: (category: any) => void;
  showCatalog: boolean;
  /** Fallback announcement (Settings › announcements) and site name (masthead fallback). */
  announcement?: string;
  siteName?: string;
};

type Target = NavDropdownEntry & { active: boolean };

/** One category-bar link: a route (page mode, custom pages) or an in-page category pick (shop mode). */
function NavEntry({ target, style, className }: { target: Target; style: CSSProperties; className: string }) {
  return target.to != null ? (
    <Link to={target.to} onClick={(e) => selectInPlace(e, target)} aria-current={target.active ? (target.onSelect ? "true" : "page") : undefined} style={style} className={className}>{target.label}</Link>
  ) : (
    <button onClick={target.onSelect} aria-current={target.active ? "true" : undefined} style={style} className={className}>{target.label}</button>
  );
}

/** The desktop category bar: categories, drop-downs for sub-categories, and in-menu pages. */
function CategoryBar({ navRef, items, design, copyDesign, color, line, stickers, pageTarget, categoryTarget, childTarget, activeLink }: {
  navRef: RefObject<HTMLElement | null>;
  items: NavItem[];
  design: any;
  copyDesign: any;
  color: string;
  line: { className: string; style: CSSProperties };
  stickers: boolean;
  pageTarget: (item: NavItem & { kind: "page" }) => Target;
  categoryTarget: (item: NavItem & { kind: "category" }) => Target;
  childTarget: (child: any) => Target;
  /** The address on screen, so the Shop link shows as the current page on every-product listing. */
  activeLink?: string;
}) {
  const linkClass = `transition-all hover:!opacity-100 hover-text-accent ${stickers ? "fm-sticker-pill" : ""}`;
  // The header's page links, the second column of a "Two link columns and one large photo" drop-down.
  const more = design?.navDropdownLayout === "columns"
    ? items.filter((item): item is NavItem & { kind: "page" } => item.kind === "page").map(pageTarget).slice(0, 8)
    : [];
  return (
    <nav
      ref={navRef}
      aria-label={getCopy(copyDesign, "ariaMainNavigation")}
      data-studio-target="menus:header-order|menus:categories|style:navlinks"
      data-studio-label="Category bar"
      data-ga-menu="categories"
      className={`hidden shrink-0 items-center md:flex ${line.className} ${stickers ? "gap-2" : ""}`}
      style={stickers ? { ["--nav-fit" as any]: (line.style as any)["--nav-fit"] } : line.style}
    >
      {items.map((item, index) => {
        // Style › Header layout › "Shop link": a link to every product, or a drop-down of All and each category.
        if (item.kind === "link") {
          const own: Target = { key: item.key, label: item.label, to: item.to, active: !!activeLink && activeLink.endsWith(item.to) };
          if (item.children.length === 0) return <NavEntry key={item.key} target={own} className={linkClass}
            style={{ ...navLinkStyle(design, own.active, color), ...(stickers ? stickerPillStyle(design, index, own.active) : {}) }} />;
          // On the home page the shop's first category is picked in place: only a listing page lights the Shop link.
          const listing = !!activeLink?.includes("/collections/");
          const entries = item.children.map(childTarget).map((entry) => (listing ? entry : { ...entry, active: false }));
          const on = own.active || entries.some((entry) => entry.active);
          return <NavDropdown key={item.key} design={design} copyDesign={copyDesign} label={item.label}
            linkStyle={{ ...navLinkStyle(design, on, color), ...(stickers ? stickerPillStyle(design, index, on) : {}) }}
            className={linkClass} all={{ ...own, key: `${item.key}:all` }} entries={entries} more={more} />;
        }
        if (item.kind === "page") {
          const target = pageTarget(item);
          return <NavEntry key={item.key} target={target} className={linkClass}
            style={{ ...navLinkStyle(design, target.active, color), ...(stickers ? stickerPillStyle(design, index) : {}) }} />;
        }
        const own = categoryTarget(item);
        const subs = item.children || [];
        // Sub-categories (Studio › Menus › Shop categories › "Sits under") → a drop-down,
        // or their own links when Style › Navigation links › "no drop-down" is on.
        if (subs.length > 0 && design?.navFlatSubcategories) {
          return [own, ...subs.map(childTarget)].map((target) => (
            <NavEntry key={target.key} target={target} className={linkClass}
              style={{ ...navLinkStyle(design, target.active, color), ...(stickers ? stickerPillStyle(design, index, target.active) : {}) }} />
          ));
        }
        if (subs.length > 0) {
          const entries = subs.map(childTarget);
          const branchActive = own.active || entries.some((entry) => entry.active);
          return (
            <NavDropdown
              key={item.key}
              design={design}
              copyDesign={copyDesign}
              label={item.label}
              linkStyle={{ ...navLinkStyle(design, branchActive, color), ...(stickers ? stickerPillStyle(design, index, branchActive) : {}) }}
              className={linkClass}
              all={{ ...own, key: `${item.key}:all` }}
              entries={entries} more={more}
            />
          );
        }
        return <NavEntry key={item.key} target={own} className={linkClass}
          style={{ ...navLinkStyle(design, own.active, color), ...(stickers ? stickerPillStyle(design, index, own.active) : {}) }} />;
      })}
    </nav>
  );
}

/** One announcement message: plain text, or a link when the message has one, then its countdown words if any. */
function AnnouncementMessage({ text, link, editable, className, countdown }: { text: string; link?: string; editable?: boolean; className?: string; countdown?: string }) {
  const edit = editable ? { "data-studio-style-text": "announcementText", "data-studio-edit-value": text } : {};
  const message = !link ? <span {...edit} className={className}>{text}</span>
    : /^(https?:|mailto:)/i.test(link) ? <a href={link} {...edit} className={`${className || ""} underline-offset-4 hover:underline`}>{text}</a>
    : <Link to={link} {...edit} className={`${className || ""} underline-offset-4 hover:underline`}>{text}</Link>;
  if (!countdown) return message;
  // translate="no": the words change every half minute, which a page translator can't follow.
  return <>{message}<span className="fm-announce-countdown ml-2 whitespace-nowrap" translate="no">{countdown}</span></>;
}

/** Style › Header & announcement bar › Announcement countdown: a clock that starts only after mount (the prerendered HTML never carries one). */
function useAnnouncementClock(on: boolean): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!on) { setNow(null); return; }
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [on]);
  return now;
}

/** Cycles through several messages (Style › Header & announcement bar › Seconds each message shows); pauses on hover/focus. */
function useRotation(count: number, seconds: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => { setIndex(0); }, [count]);
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % count), Math.max(2, Math.min(20, seconds)) * 1000);
    return () => window.clearInterval(timer);
  }, [count, seconds, paused]);
  const pause = { onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  return { index: count ? index % count : 0, pause };
}

/**
 * The promo strip above the header (Style › Header & announcement bar). Its messages come from
 * Announcement messages (several, each with an optional link and show-from / show-until days) or, when
 * that list is empty, the single Announcement text — `fallback` is Settings › announcements.
 */
// Style › Header & announcement bar › text size / weight / letter spacing, on every bar (the static
// bars used to hard-code 10px / bold / 0.3em, so only the scrolling ticker followed the controls).
function announceText(design: any) {
  return {
    fontSize: design?.announcementFontSize ?? 10,
    fontWeight: design?.announcementWeight ?? 700,
    letterSpacing: `${design?.announcementTracking ?? 0.3}em`,
  };
}

/** Style › Header & announcement bar › Close button: the × at the bar's right end (words: Text & labels › Header › announceClose). */
function AnnouncementClose({ copyDesign, onClose, background }: { copyDesign: any; onClose: () => void; background?: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={getCopy(copyDesign, "announceClose")}
      data-studio-target="style:header"
      data-studio-label="Announcement close button"
      className="fm-announce-close absolute right-1 top-1/2 z-[1] flex h-8 w-8 -translate-y-1/2 items-center justify-center opacity-80 hover:opacity-100 focus-visible:opacity-100"
      style={{ color: "inherit", backgroundColor: background }}
    >
      <X size={14} aria-hidden="true" />
    </button>
  );
}

/** The messages the bar would show (shared by the bar and the header's offset, so both agree on a closed bar). */
const barMessages = (design: any, show: boolean, fallback?: string) =>
  show ? activeAnnouncements({ ...design, announcementText: design?.announcementText ?? fallback }) : [];

function AnnouncementBar({ design, copyDesign, show, fallback, shop }: { design: any; copyDesign: any; show: boolean; fallback?: string; shop: boolean }) {
  const messages = barMessages(design, show, fallback);
  const single = !Array.isArray(design?.announcements) || !design.announcements.length;
  const { index, pause } = useRotation(messages.length, Number(design?.announcementRotateSeconds ?? 5));
  const now = useAnnouncementClock(show && announcementCountdownOn(design) && messages.some(m => m.until));
  const countdownOf = (m: { until?: string }) => (now === null ? "" : announcementCountdownText(design, copyDesign, m.until, now));
  const dismissible = announcementDismissOn(design);
  const signature = dismissible ? announcementSignature(messages) : "";
  const closed = useAnnouncementClosed(dismissible, signature);
  const onClose = useCloseAnnouncement(signature);
  if (!messages.length || closed) return null;
  const current = messages[index];
  // Room for the × so a centred message never runs under it.
  const sidePad = dismissible ? "relative px-10" : "px-6";
  if (!shop) {
    return (
      <div
        data-studio-target="style:header"
        data-studio-label="Announcement bar"
        className={`fm-announce ${sidePad} py-2.5 text-center uppercase`}
        style={{ backgroundColor: design.announcementBg || "var(--accent)", color: design.announcementColor || "var(--on-accent)", ...announceText(design) }}
        {...pause}
      >
        <AnnouncementMessage key={index} text={current.text} link={current.link} editable={single} countdown={countdownOf(current)} />
        {dismissible && <AnnouncementClose copyDesign={copyDesign} onClose={onClose} />}
      </div>
    );
  }
  const colors = { backgroundColor: design?.announcementBg || "#e8402a", color: design?.announcementColor || "#100f0d" };
  if (design?.announcementScrolling) {
    return (
      <div data-section="announcements" data-studio-target="style:header" data-studio-label="Announcement bar" className="fm-announce overflow-hidden py-2.5 sticky top-0 z-[60]" style={colors}>
        <div
          className="flex w-max animate-marquee font-bold uppercase"
          style={{
            ["--marquee-duration" as any]: `${Math.max(5, Math.min(120, design?.announcementSpeed ?? 24))}s`,
            ...announceText(design),
          }}
        >
          {[0, 1].map((copy) => single ? (
            // One message: the ticker's original markup (both copies carry the inline-edit value).
            <span key={copy} aria-hidden={copy === 1} data-studio-style-text={copy === 0 ? "announcementText" : undefined} data-studio-edit-value={current.text} className="px-8 whitespace-nowrap">
              {Array.from({ length: 4 }).map(() => current.text).join("        ")}
            </span>
          ) : (
            <span key={copy} aria-hidden={copy === 1} className="px-8 whitespace-nowrap">
              {Array.from({ length: 2 }).flatMap((_, round) => messages.map((m, i) => (
                <AnnouncementMessage key={`${round}-${i}`} text={m.text} link={copy === 0 ? m.link : undefined} className="px-8" countdown={countdownOf(m)} />
              )))}
            </span>
          ))}
        </div>
        {dismissible && <AnnouncementClose copyDesign={copyDesign} onClose={onClose} background={colors.backgroundColor} />}
      </div>
    );
  }
  return (
    <div data-section="announcements" data-studio-target="style:header" data-studio-label="Announcement bar" className={`fm-announce text-center py-2.5 ${dismissible ? "px-10" : "px-6"} uppercase sticky top-0 z-[60]`} style={{ ...colors, ...announceText(design) }} {...pause}>
      <AnnouncementMessage key={index} text={current.text} link={current.link} editable={single} countdown={countdownOf(current)} />
      {dismissible && <AnnouncementClose copyDesign={copyDesign} onClose={onClose} />}
    </div>
  );
}

/**
 * Search, wishlist, account, currency, admin link and the bag button (each has its own hide switch).
 * `flags` holds the hide switches (page mode reads them from the layered storefront design, shop mode
 * from the site design); `copyDesign` holds Text & labels and the customer-accounts switch.
 */
/** The bag as plain words, "Bag (2)" (Style › Header › "Search and bag as plain words"). */
function WordsCartButton({ copyDesign, label, color }: { copyDesign: any; label?: string; color: string }) {
  const { cartCount, setIsCartOpen } = useCart();
  return (
    <button onClick={() => setIsCartOpen(true)} style={{ color }} className="fm-hdr-cart fm-hdr-word flex min-h-11 shrink-0 items-center whitespace-nowrap text-[13px] normal-case tracking-normal transition-opacity hover:opacity-70">
      <span>{label || getCopy(copyDesign, "cartLabel")} <span translate="no">({cartCount})</span></span>
      <span className="sr-only">{getCopy(copyDesign, "ariaCart")}</span>
    </button>
  );
}

function HeaderActions({ flags, copyDesign, color, shop, onSearch, wishlistCount, showAdmin, cartButton, bookButton }: {
  flags: any;
  copyDesign: any;
  color: string;
  shop: boolean;
  onSearch: () => void;
  wishlistCount: number;
  showAdmin: boolean;
  cartButton: ReactNode;
  /** The "Book a time" button a website that leads with booking shows beside (or instead of) the bag. */
  bookButton: ReactNode;
}) {
  const bookingsLive = useBookingsLive();
  // A website that leads with booking shows a Book a time button in the bag's style; others keep the small icon.
  const bookingsLead = useBookingsLead();
  const showBookings = bookingsLinkShown(bookingsLive, flags);
  // On the booking page itself the button would point at the page it's on: the logo and menu are enough there.
  const onBookPage = /\/book\/?$/.test(useLocation().pathname);
  const eventsLive = useEventsLive();
  const classesLive = useClassesLive();
  const givingLive = useGivingLive();
  const tint = shop ? { color } : undefined;
  const hoverBg = shop ? " hover:bg-white/5" : "";
  // Style › Header › "On phones, only the menu, your name and the bag" (Warehouse, 2 December 2026): search and account
  // leave the phone header row; both stay in the phone menu.
  const phoneBagOnly = flags?.phoneHeaderBagOnly === true ? " max-md:hidden" : "";
  return (
    <>
      {!flags?.hideHeaderSearch && (flags?.headerActionsAsWords === true ? (
        // Style › Header › "Search and bag as plain words" (Gallery's Limestone Plinth): the word on computers; phones,
        // short of room beside the bag word, keep the small search icon so search is one tap away there too.
        <>
          <button onClick={onSearch} style={tint} className="fm-hdr-search-icon fm-hdr-word hidden min-h-11 items-center whitespace-nowrap text-[13px] normal-case tracking-normal transition-opacity hover:opacity-70 md:flex">
            <span data-studio-copy="navSearch">{getCopy(copyDesign, "navSearch")}</span>
          </button>
          {flags?.phoneHeaderBagOnly !== true && <button onClick={onSearch} aria-label={getCopy(copyDesign, "ariaSearch")} style={tint} className="fm-hdr-search-icon flex min-h-11 min-w-11 items-center justify-center opacity-80 transition-opacity hover:opacity-100 md:hidden">
            <Search size={16} />
          </button>}
        </>
      ) : (
        <button onClick={onSearch} aria-label={getCopy(copyDesign, "ariaSearch")} style={tint} className={`fm-hdr-search-icon flex min-h-11 min-w-11 items-center justify-center rounded-full opacity-80 transition-all hover:opacity-100${hoverBg}${phoneBagOnly}`}>
          <Search size={14} />
        </button>
      ))}
      {showBookings && !bookingsLead && (
        <Link to="/book" aria-label={getCopy(copyDesign, "bookTimeNavLink")} title={getCopy(copyDesign, "bookTimeNavLink")} data-header-bookings style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <CalendarDays size={14} aria-hidden="true" />
        </Link>
      )}
      {eventsLinkShown(eventsLive, flags) && (
        <Link to="/events" aria-label={getCopy(copyDesign, "eventsNavLink")} title={getCopy(copyDesign, "eventsNavLink")} data-header-events style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <Ticket size={14} aria-hidden="true" />
        </Link>
      )}
      {classesLinkShown(classesLive, flags) && (
        <Link to="/classes" aria-label={getCopy(copyDesign, "classesNavLink")} title={getCopy(copyDesign, "classesNavLink")} data-header-classes style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <GraduationCap size={14} aria-hidden="true" />
        </Link>
      )}
      {supportLinkShown(givingLive, flags) && (
        <Link to="/support" aria-label={getCopy(copyDesign, "supportNavLink")} title={getCopy(copyDesign, "supportNavLink")} data-header-support style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <HeartHandshake size={14} aria-hidden="true" />
        </Link>
      )}
      {!flags?.hideHeaderWishlist && (
        <Link to="/wishlist" aria-label={getCopy(copyDesign, "ariaWishlist")} style={tint} className={`${shop ? "relative " : ""}hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <Heart size={14} />
          {shop && wishlistCount > 0 && (
            <span className="absolute -top-1 -right-1 text-[8px] font-bold text-white rounded-full px-1.5 py-0.5" style={{ backgroundColor: "var(--accent)" }}>
              {wishlistCount}
            </span>
          )}
        </Link>
      )}
      {!flags?.hideHeaderAccount && accountsEnabled(copyDesign) && (
        <Link to="/account" aria-label={getCopy(copyDesign, "ariaAccount")} style={tint} className={(shop
          ? "flex items-center justify-center min-w-11 min-h-11 rounded-full hover:bg-white/5 transition-all opacity-80 hover:opacity-100"
          : "hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex") + phoneBagOnly}>
          <UserIcon size={14} />
        </Link>
      )}
      {(!flags?.hideCurrencySelector || (shop && !flags?.hideThemeToggle) || isBilingual(copyDesign)) && (
        <div className="hidden items-center justify-center gap-2 sm:flex">
          {isBilingual(copyDesign) && (() => {
            const currentLang = activeLanguageFromPath(location.pathname, copyDesign);
            const nextLang = currentLang === "fr" ? "en" : "fr";
            const target = localizedPath(location.pathname, nextLang, shopLanguageOf(copyDesign));
            return (
              <Link
                to={`${target}${location.search}`}
                style={tint}
                aria-label={nextLang === "fr" ? "Passer au français" : "Switch to English"}
                className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-75 hover:opacity-100 border border-current/20 rounded"
              >
                {nextLang.toUpperCase()}
              </Link>
            );
          })()}
          {!flags?.hideCurrencySelector && <CurrencySelector label={getCopy(copyDesign, "currencyLabel")} ariaLabel={getCopy(copyDesign, "ariaCurrency")} />}
          {shop && !flags?.hideThemeToggle && <ThemeToggle label={getCopy(copyDesign, "ariaThemeToggle")} />}
        </div>
      )}
      {showAdmin && (
        <Link to="/admin" style={tint} className="mr-2 hidden items-center gap-1.5 whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.2em] opacity-70 transition-all hover:opacity-100 sm:flex">
          <span data-studio-copy="navAdmin">{getCopy(copyDesign, "navAdmin")}</span>
        </Link>
      )}
      {/* Beside the bag there is no room on a phone: the phone menu's Book a time tab carries it there. */}
      {showBookings && bookingsLead && !onBookPage && (cartButton ? <span className="hidden sm:contents">{bookButton}</span> : bookButton)}
      {cartButton && flags?.headerActionsAsWords === true ? <WordsCartButton copyDesign={copyDesign} label={flags?.cartLabel} color={color} /> : cartButton}
    </>
  );
}

/** The header everywhere except checkout. Without `shop` it is the standalone-page header. */
export function StoreHeader({ design, pages, books, shop }: { design: any; pages: Page[]; books: Book[]; shop?: ShopHeaderContext }) {
  const [searchOpen, setSearchOpen] = useState(false);
  useStudioOverlay("search", setSearchOpen);
  // Stays mounted once opened, so closing still plays its exit animation.
  const searchUsed = useRef(false);
  if (searchOpen) searchUsed.current = true;
  const shopMode = !!shop;
  // Ctrl/⌘+K opens search on the shop pages.
  useEffect(() => {
    if (!shopMode) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shopMode]);
  const openSearch = () => setSearchOpen(true);
  // Browse and the Categories column list the shop categories the header shows (Studio › Menus › Shop categories).
  const searchCategories = useMemo(
    () => (shop ? shop.categories : layerDesign(design, design?.storefront).categories || design?.categories || []),
    [shop, design],
  );
  const searchBooks = useMemo(() => (shopMode ? getPublishedBooks(books) : books), [shopMode, books]);
  return (
    <>
      {shop
        ? <ShopHeader design={design} pages={pages} books={books} shop={shop} onSearch={openSearch} />
        : <PageHeader design={design} pages={pages} books={books} onSearch={openSearch} />}
      {searchUsed.current && <Suspense fallback={null}><SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} books={searchBooks} design={shop ? shop.surface : design} categories={searchCategories} /></Suspense>}
      {/* Section groups shown on every page: under the header, and the pop-up (Studio › Page). */}
      <GroupSections design={design} group="headerSections" books={searchBooks} />
      <PopupSections design={design} books={searchBooks} />
    </>
  );
}

/** Product, custom-page, wishlist, account, tracking and 404 header: routed category links. */
/** Header layout › Search bar: a box that looks like a search field and opens the search drawer (computers only). */
function HeaderSearchBox({ design, copyDesign, onSearch }: { design: any; copyDesign: any; onSearch: () => void }) {
  if (design?.hideHeaderSearch) return null;
  return (
    <button type="button" onClick={onSearch} className="fm-hdr-searchbox" data-studio-target="style:header|copy:Search & filters" data-studio-label="Search box">
      <Search size={15} aria-hidden="true" />
      {/* Its name starts with "Search" for screen readers, then the words shoppers see (accessibility check). */}
      <b className="sr-only">{getCopy(copyDesign, "ariaSearch")} </b>
      <span data-studio-copy="searchPlaceholder">{getCopy(copyDesign, "searchPlaceholder")}</span>
    </button>
  );
}

function PageHeader({ design, pages, books, onSearch }: { design: any; pages: Page[]; books: Book[]; onSearch: () => void }) {
  const location = useLocation();
  const { cartCount, setIsCartOpen } = useCart();
  const storefront = layerDesign(design, design?.storefront);
  const categories = storefront.categories || design?.categories || [];
  const catImages = useMemo(() => categoryImageMap(books), [books]);
  const navItems = useMemo(
    () => buildNavItems(categories, pages, storefront.navOrder),
    [categories, pages, storefront.navOrder],
  );
  // Style › Colour schemes › Header: while the header follows a scheme, its colours replace the header's own.
  const scheme = elementScheme(storefront, "header");
  const headerColor = scheme ? "var(--text-color)" : storefront.headerColor || storefront.textColor || "var(--text)";
  const headerBg = scheme ? "var(--bg-color)" : storefront.headerBg || storefront.backgroundColor || "var(--background)";
  const maxWidth = contentMaxWidth(storefront);
  // The "Admin" link is off until the owner turns it on (Studio › Style › Header icons & buttons): shoppers shouldn't see it.
  const showAdmin = storefront.hideAdminLink === false && (storefront.headerLinks?.showSys ?? true);

  const rowRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const layout = headerLayout(storefront);
  // Style › Header layout › "Float the header as a rounded bar" (off by default): the bar sits as a rounded card over
  // the page on computers (Salon's Sage Ritual, 2 December 2026). CSS `[data-hdr-floating]` in index.css.
  const floating = storefront.headerFloating === true;
  const centered = layout === "centered";
  const minimal = layout === "minimal";
  // The side menu keeps its links beside the logo (they run down the rail on computers).
  const market = layout === "market";
  // Style › Header layout › "Phone navigation style" › menu button: one row on phones (menu, name, search, bag).
  const phoneMenu = !minimal && phoneMenuInHeader({ ...design, ...design?.storefront });
  // Split: the links stay on the left of a centred logo, so they never move to a row of their own.
  const split = layout === "split";
  const navBelow = useNavBelow(centered || market ? { ...storefront, navPlacement: "below" } : layout === "rail" || split ? { ...storefront, navPlacement: "inline" } : storefront, rowRef, navRef);
  const navFit = useNavFit(storefront, navRef, navBelow);
  const line = navLineProps(storefront, navBelow, navFit);
  const headerRef = useRef<HTMLElement>(null);
  useHeaderOffset(headerRef, String(storefront.stickyHeader ?? true));
  // Style › Header layout › "Hide the header while scrolling down" (off by default): only for a sticky header.
  const revealOnScrollUp = (storefront.stickyHeader ?? true) && storefront.stickyHeaderHideOnScroll === true;
  useHeaderReveal(headerRef, revealOnScrollUp);
  const routed = (to: string, label: string, key: string): Target => ({ key, label, to, active: location.pathname.endsWith(to) });
  const pageLogo = (
    <Link to="/" state={HOME_LINK_STATE} data-hdr-fixed className="flex min-w-0 items-center md:shrink-0">
      <span className="min-w-0" data-studio-target="style:logo" data-studio-label="Logo"><LogoMark design={scheme ? { ...storefront, logoColor: undefined } : storefront} /></span>
    </Link>
  );
  const navBar = (
    <CategoryBar
      navRef={navRef}
      items={withShopLink(splitNavigation(navItems, storefront).primary, storefront, getCopy(design, "navShopLabel"))}
      design={storefront}
      activeLink={location.pathname}
      copyDesign={design}
      color={headerColor}
      line={line}
      stickers={false}
      pageTarget={(item) => routed(`/page/${item.page.slug}`, item.label, item.key)}
      categoryTarget={(item) => routed(`/collections/${slugify(item.label)}`, item.label, item.key)}
      childTarget={(k) => ({ ...routed(`/collections/${slugify(k.name)}`, k.name, `cat:${k.id}`), imageUrl: catImages.get(String(k.name || "").trim().toLowerCase()) })}
    />
  );

  return (
    <>
      <AnnouncementBar design={storefront} copyDesign={design} show={storefront.showAnnouncement ?? false} shop={false} />
      {revealOnScrollUp && <style>{HEADER_REVEAL_CSS}</style>}
      {layout === "rail" && <style>{RAIL_HEADER_CSS}</style>}
      {market && <style>{MARKET_HEADER_CSS}</style>}
      {layout === "shelf" && <style>{SHELF_HEADER_CSS}</style>}
      <header
        data-section="navigation"
        data-hdr-layout={layout}
        data-studio-target="style:header|menus:header-order|copy:Header"
        data-studio-label="Header"
        ref={headerRef}
        data-fm-header=""
        data-hdr-floating={floating ? "" : undefined}
        className={`${storefront.stickyHeader ?? true ? "sticky top-0" : "relative"} z-50`}
        style={{ backgroundColor: floating ? "transparent" : headerBg, color: headerColor }}
      >
        <div ref={rowRef} className={`fm-hdr-row mx-auto items-center gap-4 px-6 py-4 ${split ? "grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[1fr_auto_1fr]" : "flex flex-nowrap justify-between"}`} style={{ maxWidth, color: headerColor, ...(floating ? { backgroundColor: headerBg } : {}) }}>
          <div className={`flex min-w-0 flex-1 items-center ${phoneMenu ? "gap-3" : "gap-8"} md:gap-12${centered ? " justify-center order-2" : ""}`}>
            {/* The link's name comes from the logo itself (its alt text, or the words of a text logo), so what a screen
                reader says matches what shoppers see (accessibility check, plan 8.8). */}
            {minimal && <MobileStorefrontNav design={design} pages={pages} onSearch={onSearch} everywhere />}
            {phoneMenu && !centered && <PhoneHeaderMenu design={design} pages={pages} onSearch={onSearch} />}
            {!split && pageLogo}
            {!navBelow && !minimal && navBar}
          </div>
          {split && <div className="flex min-w-0 justify-center text-center">{pageLogo}</div>}
          {/* A centred logo keeps the phone menu button at the left edge, like the other headers (plan step 6 check). */}
          {centered && (phoneMenu
            ? <div className="flex flex-1 order-1"><PhoneHeaderMenu design={design} pages={pages} onSearch={onSearch} /></div>
            : <div className="flex-1 order-1" aria-hidden="true" />)}
          {(market || layout === "shelf") && <HeaderSearchBox design={storefront} copyDesign={design} onSearch={onSearch} />}
          <div data-hdr-fixed className={`${centered ? "order-3 flex-1 " : ""}flex shrink-0 flex-nowrap items-center justify-end gap-2 sm:gap-6 md:gap-8`} data-studio-target="style:header|copy:Header" data-studio-label="Header icons & cart">
            {storefront.menus?.header?.length > 0 && <div className="mr-2"><StoreMenu items={storefront.menus.header} design={storefront} /></div>}
            <HeaderActions
              flags={storefront}
              copyDesign={design}
              color={headerColor}
              shop={false}
              onSearch={onSearch}
              wishlistCount={0}
              showAdmin={showAdmin}
              bookButton={
                <Link
                  to="/book"
                  data-header-book
                  className="fm-hdr-book store-btn-primary flex shrink-0 items-center whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02]"
                  style={{ backgroundColor: storefront.buttonColor || "var(--accent)", color: storefront.buttonTextColor || "var(--on-accent)", borderRadius: "var(--btn-radius, 0)" }}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">{getCopy(design, "bookTimeNavLink")}</span>
                </Link>
              }
              cartButton={!storefront.hideCartButton && (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="fm-hdr-cart store-btn-primary group flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02]"
                  style={{ backgroundColor: storefront.buttonColor || "var(--accent)", color: storefront.buttonTextColor || "var(--on-accent)", borderRadius: "var(--btn-radius, 0)" }}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">{storefront.cartLabel || getCopy(design, "cartLabel")}</span>
                  {cartCount > 0 && (
                    <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold" style={{ backgroundColor: storefront.buttonTextColor || "var(--on-accent)", color: storefront.buttonColor || "var(--accent)" }}>{cartCount}</span>
                  )}
                  <span className="sr-only">{getCopy(design, "ariaCart")}</span>
                </button>
              )}
            />
          </div>
        </div>
        {navBelow && !minimal && (
          <div className={phoneMenu ? "max-md:hidden" : undefined} style={{ color: headerColor }}>
            <div className={`mx-auto px-6${centered ? " flex justify-center" : ""}`} style={{ maxWidth }}>{navBar}</div>
          </div>
        )}
        {!minimal && <MobileStorefrontNav design={design} pages={pages} onSearch={onSearch} />}
        <SecondaryStorefrontNav design={design} pages={pages} />
      </header>
    </>
  );
}

/** Home / catalog / collection header (MainSite): in-page category selection and the catalog's options. */
function ShopHeader({ design, pages, books, shop, onSearch }: { design: any; pages: Page[]; books: Book[]; shop: ShopHeaderContext; onSearch: () => void }) {
  const { cartCount, cartTotal, setIsCartOpen } = useCart();
  const { formatPrice } = useCurrency();
  const { ids: wishedIds } = useWishlist();
  const wishlistCount = liveWishlistCount(wishedIds, books, isLiveBook);
  const location = useLocation();
  const sf = shop.surface;
  const { categories, activeCategory, onPickCategory: pick, showCatalog } = shop;

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Categories and in-menu pages share one header bar; Studio › Menus › Header bar order sets the sequence.
  const navOrder = design?.navOrder || sf?.navOrder;
  const navItems = useMemo(() => buildNavItems(categories, pages || [], navOrder), [categories, pages, navOrder]);
  const catImages = useMemo(() => categoryImageMap(books), [books]);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navRightRef = useRef<HTMLElement>(null);
  // Header layout › Centred puts the links in their own row; Minimal moves them behind the Menu button.
  const layout = headerLayout(sf);
  const centered = layout === "centered";
  const minimal = layout === "minimal";
  // Links split around a centred logo sit inline beside it (each half is short), unless the owner picked "below".
  const splitInline = !centered && sf?.navAroundLogo === true && shop.logoPosition === "center" && (sf?.navPlacement || "auto") === "auto";
  const market = layout === "market";
  // Style › Header layout › "Phone navigation style" › menu button: one row on phones (menu, name, search, bag).
  const phoneMenu = !minimal && phoneMenuInHeader({ ...design, ...design?.storefront });
  const navBelow = useNavBelow(centered || market ? { ...sf, navPlacement: "below" } : splitInline || layout === "rail" || layout === "split" ? { ...sf, navPlacement: "inline" } : sf, headerRowRef, navRef);
  // The side menu always starts with the logo at the top of the rail; the search bar keeps it on the left; Split centres it.
  const logoPosition = centered || layout === "split" ? "center" : layout === "rail" || market ? "left" : shop.logoPosition;
  const navFit = useNavFit(sf, navRef, navBelow);
  const line = navLineProps(sf, navBelow, navFit);

  const isHeaderTransparent = sf?.transparentHeader && !scrolled;
  const headerLinks = (showCatalog ? sf?.headerLinks : shop.hero?.headerLinks) || {};
  const showBag = !design?.hideCartButton && (headerLinks.showBag ?? true);
  const showSys = design?.hideAdminLink === false && (headerLinks.showSys ?? true);
  const storefrontBg = sf?.backgroundColor || "#000000";
  const storefrontText = sf?.textColor || "#ffffff";
  const storefrontAccent = sf?.primaryColor || "#e8402a";
  const buttonBg = sf?.buttonColor || storefrontAccent;
  const buttonText = sf?.buttonTextColor || "#100f0d";
  const maxWidth = contentMaxWidth(sf);
  // Default legacy storefronts into the "reference" masthead layout unless the catalog is "modern".
  const isReferenceCatalog = usesReferenceHeader(sf);
  const headerRuleWidth = Math.max(0, Math.min(8, sf?.catalogHeaderRuleWidth ?? (isReferenceCatalog ? 4 : 1)));
  const headerMaxWidth = catalogHeaderMaxWidth(sf);
  const mastheadDesktop = Math.max(28, Math.min(96, sf?.catalogMastheadDesktop ?? 58));
  const mastheadMobile = Math.max(24, Math.min(72, sf?.catalogMastheadMobile ?? 38));
  // Catalog layout › "Space between category links, desktop" first, then Navigation links › "Space between links" (the inspector's Layout tab).
  const navGapDesktop = Math.max(4, Math.min(80, sf?.catalogNavGapDesktop ?? sf?.navGap ?? 40));
  const navGapMobile = Math.max(8, Math.min(48, sf?.catalogNavGapMobile ?? 18));
  const cartPlacement = sf?.catalogCartPlacement || "top-right";
  // Logo & wordmark › "Text logo" and "Logo / wordmark color" reach the Reference masthead too.
  const mastheadText = sf?.catalogMastheadText ?? (sf?.logoText || shop.siteName || getCopy(design, "siteName"));
  const buttonRadius = Math.max(0, Math.min(999, sf?.buttonRadius ?? 999));
  const buttonStyle = sf?.buttonStyle || "solid";
  const buttonUppercase = sf?.buttonUppercase ?? true;
  const buttonShadow = sf?.buttonShadow ?? true;
  const bagLabel = sf?.cartLabel || getCopy(design, "cartLabel");
  const stickers = sf?.navStyle === "stickers";
  const showAnnouncement = sf?.showAnnouncement ?? !isReferenceCatalog;
  const shownMessages = barMessages(sf, showAnnouncement, shop.announcement);
  const announcementClosed = useAnnouncementClosed(announcementDismissOn(sf), announcementDismissOn(sf) ? announcementSignature(shownMessages) : "");
  const announcementShown = shownMessages.length > 0 && !announcementClosed;
  const headerRef = useRef<HTMLElement>(null);
  useHeaderOffset(headerRef, `${sf?.stickyHeader ?? true}|${announcementShown}`);
  const revealOnScrollUp = (sf?.stickyHeader ?? true) && sf?.stickyHeaderHideOnScroll === true;
  useHeaderReveal(headerRef, revealOnScrollUp);

  // Style › Colour schemes › Header: while the header follows a scheme, its colours replace the header's own
  // (a transparent header stays see-through until the page scrolls).
  const headerScheme = elementScheme(sf, "header");
  const headerTextColor = headerScheme ? "var(--text-color)" : isHeaderTransparent ? storefrontText : (sf?.headerColor || storefrontText);
  const headerBgColor = isHeaderTransparent ? "transparent" : headerScheme ? "var(--bg-color)" : (sf?.headerBg || `${storefrontBg}${(sf?.headerStyle || "minimal") === "full" ? "f5" : "b3"}`);
  const headerBorderColor = isHeaderTransparent ? "transparent" : headerScheme ? "var(--border-color)" : (sf?.headerColor ? `${sf.headerColor}1a` : `${storefrontText}1a`);
  const activeName = typeof activeCategory === "string" ? activeCategory : activeCategory?.name;
  // Style › Header layout › "Float the header as a rounded bar" (see the page header above); never over a see-through
  // or masthead header.
  const floatingHeader = sf?.headerFloating === true && !isHeaderTransparent && !isReferenceCatalog;

  const primaryNav = withShopLink(splitNavigation(navItems, sf).primary, sf, getCopy(design, "navShopLabel"));
  const barOf = (items: typeof primaryNav, ref: typeof navRef) => (
    <CategoryBar
      navRef={ref}
      items={items}
      design={sf}
      copyDesign={design}
      color={headerTextColor}
      line={line}
      stickers={stickers}
      activeLink={location.pathname}
      pageTarget={(item) => ({ key: item.key, label: item.label, to: `/page/${item.page.slug}`, active: location.pathname.endsWith(`/page/${item.page.slug}`) })}
      categoryTarget={(item) => ({ key: item.key, label: item.label, to: collectionPath(item.label), active: activeName === item.label, onSelect: () => pick(item.category), imageUrl: catImages.get(String(item.label || "").trim().toLowerCase()) })}
      childTarget={(k) => ({ key: `cat:${k.id}`, label: k.name, to: collectionPath(k.name), active: activeName === k.name, onSelect: () => pick(categories.find((c: any) => c.id === k.id) || k), imageUrl: catImages.get(String(k.name || "").trim().toLowerCase()) })}
    />
  );
  const navBar = barOf(primaryNav, navRef);
  // Style › Header layout › links on both sides of a centred logo: the first half sits left, the rest right (computers).
  const around = aroundLogo(sf, logoPosition, minimal, navBelow, primaryNav);
  // Style › Navigation › "Links in the middle": a left logo, the links centred between it and the icons (Slow Season).
  const linksMiddle = sf?.navCentred === true && logoPosition === "left" && !minimal;
  const logo = (
    <Link to="/" state={HOME_LINK_STATE} style={{ color: headerTextColor }} data-hdr-fixed className="min-w-0 md:shrink-0 text-xs tracking-[0.3em] font-semibold hover:opacity-80 transition-opacity flex items-center">
      <span className="min-w-0" data-studio-target="style:logo" data-studio-label="Logo"><LogoMark design={headerScheme ? { ...shop.logoDesign, logoColor: undefined } : shop.logoDesign} /></span>
    </Link>
  );
  // An empty bag shows Style › Header › "Empty-bag amount": a number is shown as a price, anything else as typed.
  const placeholder = sf?.catalogCartTotalPlaceholder;
  const cartAmount = cartTotal > 0 ? formatPrice(cartTotal)
    : placeholder != null && String(placeholder).trim() !== "" && !Number.isFinite(Number(placeholder)) ? String(placeholder) : formatPrice(Number(placeholder ?? 0));

  return (
    <>
      {stickers && <style>{STICKER_PILL_CSS}</style>}
      {revealOnScrollUp && <style>{HEADER_REVEAL_CSS}</style>}
      {layout === "rail" && <style>{RAIL_HEADER_CSS}</style>}
      {market && <style>{MARKET_HEADER_CSS}</style>}
      {layout === "shelf" && <style>{SHELF_HEADER_CSS}</style>}
      <AnnouncementBar design={sf} copyDesign={design} show={showAnnouncement} fallback={shop.announcement} shop />
      <header
        data-section="navigation"
        data-hdr-layout={layout}
        data-studio-target="style:header|menus:header-order|copy:Header" data-studio-label="Header"
        ref={headerRef}
        data-fm-header=""
        className={`${sf?.stickyHeader ?? true ? "sticky" : "relative"} ${announcementShown ? "top-10" : "top-0"} z-50 transition-all duration-500 ${isHeaderTransparent ? "border-transparent" : isReferenceCatalog ? "" : "backdrop-blur-xl border-b"}`}
        data-hdr-floating={floatingHeader ? "" : undefined}
        style={{ backgroundColor: floatingHeader ? "transparent" : headerBgColor, borderColor: floatingHeader ? "transparent" : headerBorderColor }}
      >
        {isReferenceCatalog ? (
          <div className="mx-auto px-6 py-6" style={{ maxWidth: headerMaxWidth, color: headerTextColor }}>
            {/* Phone size up to PHONE_MAX, the desktop size above it (a 5vw clamp used to cap the desktop size at ~60px on a 1200px screen). */}
            <style>{`.fm-ref-masthead{font-size:${mastheadMobile}px}@media(min-width:${PHONE_MAX + 1}px){.fm-ref-masthead{font-size:${mastheadDesktop}px}}.fm-ref-catbar{column-gap:${navGapMobile}px}@media(min-width:${PHONE_MAX + 1}px){.fm-ref-catbar{column-gap:${navGapDesktop}px}}`}</style>
            {/* Wraps so a long masthead never pushes the bag off a phone screen; the bag then sits on its own line. */}
            <div className={`flex flex-wrap items-start gap-x-6 gap-y-3 ${shop.logoPosition === "right" ? "flex-row-reverse justify-between" : shop.logoPosition === "center" ? "justify-center relative" : "justify-between"}`}>
              <Link
                to="/"
                state={HOME_LINK_STATE}
                className={`fm-ref-masthead font-black tracking-tight leading-none hover:opacity-80 transition-opacity ${shop.logoPosition === "right" ? "text-right" : shop.logoPosition === "center" ? "text-center" : "text-left"}`}
                style={{ color: (!headerScheme && sf?.logoColor) || headerTextColor, textTransform: sf?.brandTransform || "none" }}
              >
                <span data-studio-target="style:catalogLayout|style:logo" data-studio-label="Masthead" data-studio-style-text="catalogMastheadText">{mastheadText}</span>
              </Link>
              {showBag && cartPlacement === "top-right" && (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className={`flex shrink-0 items-center gap-2 pt-1 text-lg md:text-2xl font-black leading-none whitespace-nowrap hover:opacity-70 transition-opacity ${shop.logoPosition === "center" ? "absolute right-0 top-0" : shop.logoPosition === "right" ? "" : "ml-auto"}`}
                  style={{ color: headerTextColor }}
                >
                  <ShoppingCart size={28} strokeWidth={2.4} />
                  <span>{cartCount}</span>
                  <span aria-hidden="true" className="font-light">|</span>
                  <span>{cartAmount}</span>
                  <span className="sr-only">{getCopy(design, "ariaCart")}</span>
                </button>
              )}
            </div>
            <div className="mt-6" style={{ borderTop: `${headerRuleWidth}px solid ${(!headerScheme && sf?.borderColor) || headerBorderColor || "#B1B1AA"}` }} />
            <div data-studio-target="menus:header-order|menus:categories|style:navlinks" data-studio-label="Category bar" data-ga-menu="categories" className="fm-ref-catbar py-5 flex flex-wrap items-center text-base font-black" style={{ rowGap: 12 }}>
              {referenceNavCategories(categories, sf).map((cat: any, index: number) => {
                const catName = typeof cat === "string" ? cat : cat.name;
                const isActive = activeName === catName;
                const subs = childCategories(cat, categories).filter((k: any) => k.showInNav !== false);
                if (subs.length > 0) {
                  const branchActive = isActive || subs.some((k: any) => k.name === activeName);
                  return (
                    <NavDropdown
                      key={catName}
                      design={sf}
                      copyDesign={design}
                      studioTarget={false}
                      label={catName}
                      linkStyle={{ color: headerTextColor, fontSize: "inherit", fontWeight: "inherit", opacity: branchActive ? 1 : 0.7, ...ownNavLinkStyle(sf, branchActive), ...(stickers ? stickerPillStyle(sf, index, branchActive) : {}) }}
                      className={`hover:!opacity-100${stickers ? " fm-sticker-pill" : ""}`}
                      all={{ key: `${catName}:all`, label: catName, to: collectionPath(catName), active: isActive, onSelect: () => pick(cat) }}
                      entries={subs.map((k: any) => ({ key: `cat:${k.id}`, label: k.name, to: collectionPath(k.name), active: activeName === k.name, onSelect: () => pick(categories.find((c: any) => c.id === k.id) || k), imageUrl: catImages.get(String(k.name || "").trim().toLowerCase()) }))}
                    />
                  );
                }
                return (
                  <NavEntry key={catName} target={{ key: catName, label: catName, to: collectionPath(catName), active: isActive, onSelect: () => pick(cat) }}
                    className={`${isActive ? "opacity-100" : "opacity-70 hover:opacity-100"}${stickers ? " fm-sticker-pill" : ""}`}
                    style={{ ...ownNavLinkStyle(sf, isActive), ...(stickers ? stickerPillStyle(sf, index, isActive) : {}) }} />
                );
              })}
              {splitNavigation(navItems, sf).primary.filter(item => item.kind === "page").map((item: any) => item.page).map((page: any) => (
                <Link key={page.id} to={`/page/${page.slug}`} className="hover:opacity-70 transition-opacity" style={ownNavLinkStyle(sf, location.pathname.endsWith(`/page/${page.slug}`))}>{page.title}</Link>
              ))}
              {/* Menus › Header menu: the same links the Modern and page headers show. */}
              {sf?.menus?.header?.length > 0 && <StoreMenu items={sf.menus.header} design={sf} />}
              {!design?.hideHeaderSearch && <button onClick={onSearch} className="hover:opacity-70 transition-opacity"><span data-studio-copy="navSearch">{getCopy(design, "navSearch")}</span></button>}
              {showSys && (
                <Link to="/admin" className="hover:opacity-100 transition-opacity opacity-70"><span data-studio-copy="navAdmin">{getCopy(design, "navAdmin")}</span></Link>
              )}
              {showBag && cartPlacement === "nav-end" && (
                <button onClick={() => setIsCartOpen(true)} aria-label={getCopy(design, "ariaCart")} className="hover:opacity-70 transition-opacity">
                  {cartCount} | {cartAmount}
                </button>
              )}
            </div>
            <div style={{ borderTop: `${headerRuleWidth}px solid ${(!headerScheme && sf?.borderColor) || headerBorderColor || "#B1B1AA"}` }} />
          </div>
        ) : (
          <div ref={headerRowRef} className={`fm-hdr-row mx-auto px-6 py-4 items-center gap-4 ${around ? "grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]" : logoPosition === "center" ? "grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[1fr_auto_1fr]" : linksMiddle ? "grid grid-cols-[1fr_auto_1fr]" : "flex flex-nowrap justify-between"}`} style={{ maxWidth, ...(floatingHeader ? { backgroundColor: headerBgColor } : {}) }}>
            <div className={`flex min-w-0 items-center ${phoneMenu ? "gap-3" : "gap-8"} md:gap-12 flex-1 ${logoPosition === "center" ? "" : "flex-initial"}`}>
              {minimal && <MobileStorefrontNav design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!design?.hideThemeToggle} everywhere />}
              {phoneMenu && <PhoneHeaderMenu design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!design?.hideThemeToggle} />}
              {logoPosition === "left" && logo}
              {around ? barOf(around.left, navRef) : !navBelow && !minimal && !linksMiddle && navBar}
            </div>
            {linksMiddle && <div className="flex min-w-0 justify-center">{!navBelow && navBar}</div>}
            {/* On phones the middle column takes the room left between the menu and the icons, so a long name wraps there
                instead of running under them; computers keep the logo exactly centred. */}
            {logoPosition === "center" && <div className={`${around ? "" : "flex-1 "}flex min-w-0 justify-center text-center`}>{logo}</div>}
            {(market || layout === "shelf") && <HeaderSearchBox design={design} copyDesign={design} onSearch={onSearch} />}
            <div data-hdr-fixed data-studio-target="style:header|copy:Header" data-studio-label="Header icons & cart" className={`flex shrink-0 flex-nowrap gap-2 sm:gap-6 md:gap-8 items-center flex-1 justify-end ${logoPosition === "right" ? "flex-initial" : ""}`}>
              {logoPosition === "right" && logo}
              {around && <div className="mr-auto hidden md:block md:pl-10">{barOf(around.right, navRightRef)}</div>}
              {sf?.menus?.header?.length > 0 && (
                <div className="mr-2" style={{ color: headerTextColor }}><StoreMenu items={sf.menus.header} design={sf} /></div>
              )}
              <HeaderActions
                flags={design}
                copyDesign={design}
                color={headerTextColor}
                shop
                onSearch={onSearch}
                wishlistCount={wishlistCount}
                showAdmin={showSys}
                bookButton={
                  <Link
                    to="/book"
                    data-header-book
                    className={`fm-hdr-book flex shrink-0 items-center whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02] store-btn-primary ${buttonShadow ? "shadow-lg" : ""} ${stickers ? "fm-sticker-pill" : ""}`}
                    style={{
                      backgroundColor: buttonStyle === "solid" ? buttonBg : "transparent",
                      color: buttonStyle === "solid" ? buttonText : buttonBg,
                      border: buttonStyle !== "solid" ? `1px solid ${buttonBg}` : "none",
                      borderRadius: buttonRadius,
                      ...(stickers ? { borderRadius: pillRadius(sf?.navPillRadius), transform: "rotate(-2deg)" } : {}),
                    }}
                  >
                    <span className={`text-[10px] tracking-[0.2em] font-semibold ${buttonUppercase ? "uppercase" : ""}`}>{getCopy(design, "bookTimeNavLink")}</span>
                  </Link>
                }
                cartButton={showBag && (
                  <button
                    onClick={() => setIsCartOpen(true)}
                    className={`fm-hdr-cart group flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02] store-btn-primary ${buttonShadow ? "shadow-lg" : ""} ${stickers ? "fm-sticker-pill" : ""}`}
                    style={{
                      backgroundColor: buttonStyle === "solid" ? buttonBg : "transparent",
                      color: buttonStyle === "solid" ? buttonText : buttonBg,
                      border: buttonStyle !== "solid" ? `1px solid ${buttonBg}` : "none",
                      borderRadius: buttonRadius,
                      ...(stickers ? { borderRadius: pillRadius(sf?.navPillRadius), transform: "rotate(2deg)" } : {}),
                    }}
                  >
                    {/* The bag's name starts with its visible words, then the screen-reader words from Text & labels
                        (accessibility check, plan 8.8). */}
                    <span className={`text-[10px] tracking-[0.2em] font-semibold ${buttonUppercase ? "uppercase" : ""}`}>{bagLabel}</span>
                    {cartCount > 0 && (
                      <span
                        style={{
                          backgroundColor: buttonStyle === "solid" ? buttonText : buttonBg,
                          color: buttonStyle === "solid" ? buttonBg : buttonText,
                        }}
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full transition-colors"
                      >
                        {cartCount}
                      </span>
                    )}
                    <span className="sr-only">{getCopy(design, "ariaCart")}</span>
                  </button>
                )}
              />
            </div>
          </div>
        )}
        {!isReferenceCatalog && navBelow && !minimal && (
          <div className={`border-t${phoneMenu ? " max-md:hidden" : ""}`} style={{ borderColor: headerBorderColor }}>
            <div className={`mx-auto px-6${centered ? " flex justify-center" : ""}`} style={{ maxWidth }}>{navBar}</div>
          </div>
        )}
        {!minimal && <MobileStorefrontNav design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!design?.hideThemeToggle} />}
        <SecondaryStorefrontNav design={design} pages={pages || []} />
      </header>
    </>
  );
}

/** Links on both sides of a centred logo (`navAroundLogo`): the first half on the left, the rest on the right; null when off. */
export function aroundLogo<T>(sf: any, logoPosition: string, minimal: boolean, navBelow: boolean, items: T[]) {
  if (sf?.navAroundLogo !== true || logoPosition !== "center" || minimal || navBelow || items.length < 2) return null;
  const half = Math.ceil(items.length / 2);
  return { left: items.slice(0, half), right: items.slice(half) };
}
