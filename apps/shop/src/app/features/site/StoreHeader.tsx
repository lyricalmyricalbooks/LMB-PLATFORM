import { openEdge, openFace } from "./buttonStyleEverywhere";
import { bandInk, headerDots, pageColour } from "./bandLayout";
import { headerOnPhoto, openingPhoto } from "./headerOnPhoto";
import { halfColour, halfOpening, halfVars } from "./halfLayout";
import { groupSections } from "./sectionGroups";
import { type CSSProperties, type ReactNode, type RefObject, Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { CalendarDays, GraduationCap, Heart, HeartHandshake, Search, ShoppingCart, Ticket, User as UserIcon, X } from "lucide-react";
import { useCart } from "../../CartContext";
import { CurrencySelector, useCurrency } from "../../CurrencyContext";
import { isBilingual } from "./shopLanguage";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { LogoMark } from "../../components/LogoMark";
import { MegaMenuItem, StoreMenu } from "../../components/StoreMenu";
import { ThemeToggle } from "../../components/theme/ThemeToggle";
import { liveWishlistCount, useWishlist } from "../../lib/wishlist";
import { signInClick } from "./account/openSignIn";
import { accountsEnabled } from "./customerAccounts";
import { layerDesign } from "./designModel";
import { catalogHeaderMaxWidth, contentMaxWidth, navLineProps, navLinkStyle as barLinkStyle, ownNavLinkStyle, pillRadius, useNavBelow, useNavFit } from "./headerNav";
import { PHONE_MAX } from "./breakpoints";
import { isLiveBook } from "./liveBook";
import { SmartLink } from "./SmartLink";
import { MobileStorefrontNav, PhoneHeaderMenu, phoneMenuInHeader, phoneMenuWord, SocialIconRow } from "./MobileStorefrontNav";
import { NavDropdown, selectInPlace, type NavDropdownEntry } from "./NavDropdown";
import { headerButtonTo, headerSearchLook, SEARCH_BOX_CSS, storefrontCategories, type HeaderSearchLook } from "./headerPieces";
import { headerLayout, headerShape, MARKET_HEADER_CSS, RAIL_HEADER_CSS, SHELF_HEADER_CSS, RAIL_MIN_WIDTH } from "./headerLayout";
import { bookingsLinkShown, useBookingsLead, useBookingsLive } from "./bookingsLive";
import { eventsLinkShown, useEventsLive } from "./eventsLive";
import { classesLinkShown, useClassesLive } from "./classesLive";
import { supportLinkShown, useGivingLive } from "./supportLive";
import { buildNavItems, catName as nameOf, childCategories, headerNav, navWord, referenceNavCategories, splitNavigation, usesReferenceHeader, type NavItem } from "./navItems";
import { linkTone, shapeLinks, shapeLinkStyle, shapeVars } from "./headerShapes";
import { HeaderShapes } from "./HeaderShapes.tsx";
import { useWideScreen } from "./useWideScreen";
import { headerPlaces, OWN_HEADER_CSS, phoneLogoSide, type PlacedPiece } from "./headerPlaces";
import { isExternal, resolveHref, type MenuItem } from "./storeMenu";
// Search loads the first time it opens (button, Ctrl/⌘+K or Studio's Search pop-over), not with every page.
const SearchOverlay = lazy(() => import("./SearchOverlay").then(m => ({ default: m.SearchOverlay })));
import { SecondaryStorefrontNav } from "./SecondaryStorefrontNav";
import { getPublishedBooks, resolveLogoDesign, resolveLogoPosition } from "./selectors";
import { useShopSocial } from "./shopSocial";
import { getCopy } from "./storeCopy";
import { HOME_LINK_STATE } from "./homeLink";
import { useHeaderOffset, useHeight } from "./headerOffset";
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
 * The one storefront header (Studio 2.0 · 2.1; one header on every page since 22 December 2026). Every public page
 * renders it, checkout keeps its own minimal header. The home, shop and category pages (MainSite) pass `shop`: their
 * category links pick a category in place (they are still real /collections/<slug> links, so crawlers and Ctrl/⌘-click
 * open the collection page) and a see-through header can sit over the first picture. Every other page (product, custom
 * pages, journal, wishlist, account, tracking, 404) draws the same header from the shop's own design (`pageContext`),
 * with links that open the category's page. storeChrome.parity.test.tsx guards every id, class and Studio hook.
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

/** A colour with see-through hex digits after it; a theme's own colour name mixes to the same amount. */
const see = (color: string, alpha: string) => (color.startsWith("var(") ? `color-mix(in srgb, ${color} ${Math.round(parseInt(alpha, 16) / 2.55)}%, transparent)` : `${color}${alpha}`);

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
  activeCategory?: any;
  /** Home, shop and category pages pick a category in place; without it the links open the category's page. */
  onPickCategory?: (category: any) => void;
  showCatalog: boolean;
  /** Fallback announcement (Settings › announcements) and site name (masthead fallback). */
  announcement?: string;
  siteName?: string;
};

type Target = NavDropdownEntry & { active: boolean };

/** One category-bar link: a route (page mode, custom pages) or an in-page category pick (shop mode). */
function NavEntry({ target, style, className }: { target: Target; style: CSSProperties; className: string }) {
  return target.to != null ? (
    <SmartLink newTab to={target.to} onClick={(e) => selectInPlace(e, target)} aria-current={target.active ? (target.onSelect ? "true" : "page") : undefined} style={style} className={className}>{target.label}</SmartLink>
  ) : (
    <button onClick={target.onSelect} aria-current={target.active ? "true" : undefined} style={style} className={className}>{target.label}</button>
  );
}

/** An own link's sub-links for a drop-down; a sub-link's own links follow it. */
const ownEntries = (items: MenuItem[], here: string, photoOf?: (to: string) => string | undefined): Target[] => items.flatMap((item) => {
  const to = resolveHref(item);
  return [{ key: `menu:${item.id}`, label: item.label, to, active: !isExternal(item) && to !== "/" && here.endsWith(to), ...(photoOf ? { photo: item.image || photoOf(to) } : {}) }, ...ownEntries(item.children || [], here, photoOf)];
});

/** One of the owner's own links in the bar (one list of links): a link, a drop-down of its sub-links, or a mega menu. */
function OwnNavItem({ item, here, design, copyDesign, styleOf, className, photoOf }: {
  item: NavItem & { kind: "own" }; here: string; design: any; copyDesign: any; styleOf: (active: boolean) => CSSProperties; className: string; photoOf?: (to: string) => string | undefined;
}) {
  const [own] = ownEntries([{ ...item.item, children: [] }], here);
  const photos = item.item.photos === true;
  const entries = ownEntries(item.item.children || [], here, photos ? photoOf : undefined);
  if (!entries.length) return <NavEntry target={own} className={className} style={styleOf(own.active)} />;
  const on = entries.some((entry) => entry.active);
  if (item.item.mega === true && !photos) return <MegaMenuItem item={item.item} design={design} linkStyle={styleOf(on)} className={className} />;
  return <NavDropdown design={design} copyDesign={copyDesign} label={item.label} linkStyle={styleOf(on)} className={className} studioTarget={false} hideAll photos={photos} all={own} entries={entries} />;
}

/** The desktop category bar: categories, drop-downs for sub-categories, and in-menu pages. */
function CategoryBar({ navRef, items, design, copyDesign, color, line, stickers, pageTarget, categoryTarget, childTarget, activeLink, photoOf, plain = false, shaped }: {
  /** One of the headers that aren't a row (headerShapes.ts): its own list class and link look. */
  shaped?: { className: string; name?: string; many?: boolean; look: (item: NavItem, active: boolean, tint: string) => CSSProperties };
  /** The picture of what an address leads to, for links that open as photo cards. */
  photoOf?: (to: string) => string | undefined;
  /** The big-name header: only the links, in that header's own type; it draws the row (and its Studio hook) itself. */
  plain?: boolean;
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
  const linkClass = shaped ? "" : `${plain ? "transition-opacity hover:!opacity-100" : "transition-all hover:!opacity-100 hover-text-accent"} ${stickers ? "fm-sticker-pill" : ""}`;
  const linkLook = (item: NavItem) => (d: any, active: boolean, tint: string): CSSProperties => (shaped ? shaped.look(item, active, tint) : plain
    ? { color: tint, fontSize: "inherit", fontWeight: "inherit", opacity: active ? 1 : 0.7, textTransform: "inherit", ...ownNavLinkStyle(d, active) } : barLinkStyle(d, active, tint));
  // The header's page links, the second column of a "Two link columns and one large photo" drop-down.
  const more = design?.navDropdownLayout === "columns"
    ? items.filter((item): item is NavItem & { kind: "page" } => item.kind === "page").map(pageTarget).slice(0, 8)
    : [];
  const links = items.map((item, index) => {
        const navLinkStyle = linkLook(item);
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
            className={linkClass} all={{ ...own, key: `${item.key}:all` }} entries={entries} more={more} photos={item.photos} />;
        }
        if (item.kind === "own") return <OwnNavItem key={item.key} item={item} here={activeLink || ""} design={design} copyDesign={copyDesign} className={linkClass} photoOf={photoOf}
          styleOf={(on) => ({ ...navLinkStyle(design, on, color), ...(stickers ? stickerPillStyle(design, index, on) : {}) })} />;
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
              entries={entries} more={more} photos={item.photos}
            />
          );
        }
        return <NavEntry key={item.key} target={own} className={linkClass}
          style={{ ...navLinkStyle(design, own.active, color), ...(stickers ? stickerPillStyle(design, index, own.active) : {}) }} />;
  });
  if (plain) return <>{links}</>;
  if (shaped) return items.length ? <nav aria-label={shaped.name || getCopy(copyDesign, "ariaMainNavigation")} data-studio-target="menus:header-order|menus:categories|style:navlinks" data-studio-label="Category bar" data-ga-menu="categories"
    data-many={shaped.many ? "" : undefined} className={`fm-hx-links ${shaped.className}`}>{links}</nav> : null;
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
      {links}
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
    textTransform: design?.announcementCase === "none" ? "none" as const : "uppercase" as const,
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

function AnnouncementBar({ barRef, design, copyDesign, show, fallback }: { barRef: RefObject<HTMLDivElement | null>; design: any; copyDesign: any; show: boolean; fallback?: string }) {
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
  const colors = { backgroundColor: design?.announcementBg || "#e8402a", color: design?.announcementColor || "#100f0d" };
  if (design?.announcementScrolling) {
    return (
      <div ref={barRef} data-section="announcements" data-studio-target="style:header" data-studio-label="Announcement bar" className="fm-announce overflow-hidden py-2.5 sticky top-0 z-[60]" style={colors}>
        <div
          className="flex w-max animate-marquee font-bold"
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
    <div ref={barRef} data-section="announcements" data-studio-target="style:header" data-studio-label="Announcement bar" className={`fm-announce text-center py-2.5 ${dismissible ? "px-10" : "px-6"} sticky top-0 z-[60]`} style={{ ...colors, ...announceText(design) }} {...pause}>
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
    <button onClick={() => setIsCartOpen(true)} data-studio-target="style:header|copy:Header" data-studio-label="Header bag" style={{ color }} className="fm-hdr-cart fm-hdr-word flex min-h-11 shrink-0 items-center whitespace-nowrap text-[13px] normal-case tracking-normal transition-opacity hover:opacity-70">
      <span>{label || getCopy(copyDesign, "cartLabel")} <span translate="no">({cartCount})</span></span>
      <span className="sr-only">{getCopy(copyDesign, "ariaCart")}</span>
    </button>
  );
}

function HeaderActions({ flags, copyDesign, color, search, onSearch, wishlistCount, showAdmin, cartButton, bookButton, only }: {
  flags: any;
  copyDesign: any;
  color: string;
  /** How search shows; null where the header draws it itself (the big-name header's word). */
  search: HeaderSearchLook | null;
  onSearch: () => void;
  wishlistCount: number;
  showAdmin: boolean;
  cartButton: ReactNode;
  /** The "Book a time" button a website that leads with booking shows beside (or instead of) the bag. */
  bookButton: ReactNode;
  /** Header layout › Your own draws each piece where the owner put it: only this one. */
  only?: PlacedPiece | "admin";
}) {
  const draws = (id: PlacedPiece | "admin") => !only || only === id;
  // Currency, light and dark, and language: small phones have them in the menu instead.
  const roomForChoices = useWideScreen("(max-width:639.98px)");
  const bookingsLive = useBookingsLive();
  // A website that leads with booking shows a Book a time button in the bag's style; others keep the small icon.
  const bookingsLead = useBookingsLead();
  const showBookings = bookingsLinkShown(bookingsLive, flags);
  // On the booking page itself the button would point at the page it's on: the logo and menu are enough there.
  const onBookPage = /\/book\/?$/.test(useLocation().pathname);
  const eventsLive = useEventsLive();
  const classesLive = useClassesLive();
  const givingLive = useGivingLive();
  const social = useShopSocial();
  const buttonTo = headerButtonTo(flags);
  const tint = { color };
  const hoverBg = " hover:bg-white/5";
  // Style › Header › "On phones, only the menu, your name and the bag" (Warehouse, 2 December 2026): search and account
  // leave the phone header row; both stay in the phone menu.
  const phoneBagOnly = flags?.phoneHeaderBagOnly === true ? " max-md:hidden" : "";
  return (
    <>
      {draws("search") && search && !flags?.hideHeaderSearch && (search === "word" ? (
        // Style › Header › "Search and bag as plain words" (Gallery's Limestone Plinth): the word on computers; phones,
        // short of room beside the bag word, keep the small search icon so search is one tap away there too.
        <>
          <button onClick={onSearch} data-studio-target="style:header|copy:Header" data-studio-label="Header search" style={tint} className="fm-hdr-search-icon fm-hdr-word hidden min-h-11 items-center whitespace-nowrap text-[13px] normal-case tracking-normal transition-opacity hover:opacity-70 md:flex">
            <span data-studio-copy="navSearch">{getCopy(copyDesign, "navSearch")}</span>
          </button>
          {flags?.phoneHeaderBagOnly !== true && <button onClick={onSearch} aria-label={getCopy(copyDesign, "ariaSearch")} data-studio-target="style:header|copy:Header" data-studio-label="Header search" style={tint} className="fm-hdr-search-icon flex min-h-11 min-w-11 items-center justify-center opacity-80 transition-opacity hover:opacity-100 md:hidden">
            <Search size={16} />
          </button>}
        </>
      ) : (
        <button onClick={onSearch} aria-label={getCopy(copyDesign, "ariaSearch")} data-studio-target="style:header|copy:Header" data-studio-label="Header search" style={tint} className={`fm-hdr-search-icon flex min-h-11 min-w-11 items-center justify-center rounded-full opacity-80 transition-all hover:opacity-100${hoverBg}${phoneBagOnly}`}>
          <Search size={14} />
        </button>
      ))}
      {draws("bookings") && showBookings && !bookingsLead && (
        <Link to="/book" aria-label={getCopy(copyDesign, "bookTimeNavLink")} title={getCopy(copyDesign, "bookTimeNavLink")} data-header-bookings style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <CalendarDays size={14} aria-hidden="true" />
        </Link>
      )}
      {draws("events") && eventsLinkShown(eventsLive, flags) && (
        <Link to="/events" aria-label={getCopy(copyDesign, "eventsNavLink")} title={getCopy(copyDesign, "eventsNavLink")} data-header-events style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <Ticket size={14} aria-hidden="true" />
        </Link>
      )}
      {draws("classes") && classesLinkShown(classesLive, flags) && (
        <Link to="/classes" aria-label={getCopy(copyDesign, "classesNavLink")} title={getCopy(copyDesign, "classesNavLink")} data-header-classes style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <GraduationCap size={14} aria-hidden="true" />
        </Link>
      )}
      {draws("support") && supportLinkShown(givingLive, flags) && (
        <Link to="/support" aria-label={getCopy(copyDesign, "supportNavLink")} title={getCopy(copyDesign, "supportNavLink")} data-header-support style={tint} className={`hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <HeartHandshake size={14} aria-hidden="true" />
        </Link>
      )}
      {draws("saved") && !flags?.hideHeaderWishlist && (
        <Link to="/wishlist" aria-label={getCopy(copyDesign, "ariaWishlist")} data-studio-target="style:header|copy:Header" data-studio-label="Header saved items" style={tint} className={`relative hidden h-9 w-9 items-center justify-center rounded-full opacity-50 transition-all hover:opacity-100 sm:flex${hoverBg}`}>
          <Heart size={14} />
          {wishlistCount > 0 && (
            <span className="absolute -top-1 -right-1 text-[8px] font-bold text-white rounded-full px-1.5 py-0.5" style={{ backgroundColor: "var(--accent)" }}>
              {wishlistCount}
            </span>
          )}
        </Link>
      )}
      {draws("account") && !flags?.hideHeaderAccount && accountsEnabled(copyDesign) && (
        <Link to="/account" onClick={signInClick} aria-label={getCopy(copyDesign, "ariaAccount")} data-studio-target="style:header|copy:Header" data-studio-label="Header account" style={tint} className={`flex items-center justify-center min-w-11 min-h-11 rounded-full hover:bg-white/5 transition-all opacity-80 hover:opacity-100${phoneBagOnly}`}>
          <UserIcon size={14} />
        </Link>
      )}
      {roomForChoices && ((draws("currency") && !flags?.hideCurrencySelector) || (draws("theme") && !flags?.hideThemeToggle) || (draws("language") && isBilingual(copyDesign))) && (
        <div className="hidden items-center justify-center gap-2 sm:flex">
          {draws("language") && <LanguageSwitcher design={copyDesign} />}
          {draws("currency") && !flags?.hideCurrencySelector && <CurrencySelector label={getCopy(copyDesign, "currencyLabel")} ariaLabel={getCopy(copyDesign, "ariaCurrency")} />}
          {draws("theme") && !flags?.hideThemeToggle && <ThemeToggle label={getCopy(copyDesign, "ariaThemeToggle")} />}
        </div>
      )}
      {draws("admin") && showAdmin && (
        <Link to="/admin" style={tint} className="mr-2 hidden items-center gap-1.5 whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.2em] opacity-70 transition-all hover:opacity-100 sm:flex">
          <span data-studio-copy="navAdmin">{getCopy(copyDesign, "navAdmin")}</span>
        </Link>
      )}
      {draws("social") && flags?.showSocialInHeader === true && social.length > 0 && <SocialIconRow design={copyDesign} links={social} color={color} header className="fm-hdr-social hidden items-center md:flex" />}
      {/* Style › Header › "Button in the header": the owner's own words and link. Phones carry it in the menu. */}
      {draws("button") && buttonTo && <SmartLink to={buttonTo} data-header-button="" data-studio-target="style:header|copy:Header" data-studio-label="Header button" style={{ ...tint, borderColor: "currentColor", borderRadius: Math.max(0, Math.min(999, flags?.buttonRadius ?? 999)) }}
        className="fm-hdr-button hidden min-h-9 shrink-0 items-center whitespace-nowrap border px-4 py-2 text-[12px] font-semibold transition-opacity hover:opacity-70 md:flex">
        <span data-studio-copy="headerButtonLabel">{getCopy(copyDesign, "headerButtonLabel")}</span>
      </SmartLink>}
      {/* Beside the bag there is no room on a phone: the phone menu's Book a time tab carries it there. */}
      {draws("bookings") && showBookings && bookingsLead && !onBookPage && (cartButton ? <span className="hidden sm:contents">{bookButton}</span> : bookButton)}
      {!draws("bag") ? null : cartButton && flags?.headerActionsAsWords === true ? <WordsCartButton copyDesign={copyDesign} label={flags?.cartLabel} color={color} /> : cartButton}
    </>
  );
}

/**
 * The header of a page that isn't the home, shop or a category page: the shop pages' own look and choices, so the header
 * is the same everywhere. Only the see-through header stays with the pages that have a picture under it (StoreChrome.tsx
 * says so for the missing page with its photo behind the words).
 */
function pageContext(design: any, settings: any, overPhoto = false): ShopHeaderContext {
  const storefront = layerDesign(design, design?.storefront);
  const surface = {
    ...storefront, transparentHeader: overPhoto && storefront.transparentHeader === true,
    backgroundColor: storefront.backgroundColor || "var(--background)", textColor: storefront.textColor || "var(--text)",
    primaryColor: storefront.primaryColor || "var(--accent)", buttonTextColor: storefront.buttonTextColor || "var(--on-accent)",
  };
  return {
    surface, hero: surface, showCatalog: true,
    logoDesign: resolveLogoDesign(design?.storefront, [design?.heroPage, design]),
    logoPosition: resolveLogoPosition(design?.storefront, [design?.heroPage, design]),
    categories: storefrontCategories(design?.categories || storefront.categories).map((cat: any, i: number) => (typeof cat === "string" ? { id: `cat-${i}`, name: cat, description: "", showInNav: true } : cat)),
    announcement: settings?.announcements?.[0]?.message,
    siteName: settings?.info?.name,
  };
}

/** The header everywhere except checkout. Pages without `shop` pass `settings` (the shop's name and first announcement). */
export function StoreHeader({ design, pages, books, shop: own, settings, overPhoto }: { /** The page has a photo under the header, which may then be see-through. */ overPhoto?: boolean; design: any; pages: Page[]; books: Book[]; shop?: ShopHeaderContext; settings?: any }) {
  const [searchOpen, setSearchOpen] = useState(false);
  useStudioOverlay("search", setSearchOpen);
  // Stays mounted once opened, so closing still plays its exit animation.
  const searchUsed = useRef(false);
  if (searchOpen) searchUsed.current = true;
  // Ctrl/⌘+K opens search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const openSearch = () => setSearchOpen(true);
  const page = useMemo(() => (own ? null : pageContext(design, settings, overPhoto)), [own, design, settings, overPhoto]);
  const shop = own || page!;
  const searchBooks = useMemo(() => getPublishedBooks(books), [books]);
  return (
    <>
      <ShopHeader design={design} pages={pages} books={books} shop={shop} onSearch={openSearch} />
      {/* Browse and the Categories column list the shop categories the header shows (Studio › Menus › Shop categories). */}
      {searchUsed.current && <Suspense fallback={null}><SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} books={searchBooks} design={own ? own.surface : design} categories={shop.categories} /></Suspense>}
      {/* Section groups shown on every page: under the header, and the pop-up (Studio › Page). */}
      <GroupSections design={design} group="headerSections" books={searchBooks} />
      <PopupSections design={design} books={searchBooks} />
    </>
  );
}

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

/** The header itself (see the note at the top of the file). */
function ShopHeader({ design, pages, books, shop, onSearch }: { design: any; pages: Page[]; books: Book[]; shop: ShopHeaderContext; onSearch: () => void }) {
  const { cartCount, cartTotal, setIsCartOpen } = useCart();
  const { formatPrice } = useCurrency();
  const { ids: wishedIds } = useWishlist();
  const wishlistCount = liveWishlistCount(wishedIds, books, isLiveBook);
  const location = useLocation();
  const sf = shop.surface;
  // The switches read the whole shop's choice; a page without its own canvas reads them with the shop page's on top.
  const flags = shop.onPickCategory ? design : sf;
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
  const wide = useWideScreen();
  const headerRowRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navRightRef = useRef<HTMLElement>(null);
  // Header layout › Centred puts the links in their own row; Minimal moves them behind the Menu button.
  const layout = headerLayout(sf);
  const centered = layout === "centered";
  const minimal = layout === "minimal";
  // Six layouts aren't one straight row: HeaderShapes.tsx places the same links and pieces (30 December 2026).
  const shape = headerShape(layout);
  const keepRef = useRef<HTMLDivElement>(null);
  const slimRef = useRef<HTMLDivElement>(null);
  const [shapePast, setShapePast] = useState(false);
  // Links split around a centred logo sit inline beside it (each half is short), unless the owner picked "below".
  const splitInline = !centered && sf?.navAroundLogo === true && shop.logoPosition === "center" && (sf?.navPlacement || "auto") === "auto";
  const market = layout === "market";
  // Header layout › Your own: each piece where the owner put it. Phones draw the ordinary row.
  const own = layout === "own" ? headerPlaces(sf) : null;
  const placed = own && wide ? own : null;
  // The two search-box layouts give the box its own place in the row; the others put it with the icons.
  const search = headerSearchLook(sf);
  const boxInRow = search === "box" && (market || layout === "shelf");
  // Style › Header layout › "Phone navigation style" › menu button: one row on phones (menu, name, search, bag).
  const phoneMenu = !minimal && phoneMenuInHeader({ ...design, ...design?.storefront });
  // The Classic header lists its links in rows on phones; the owner can fold them into the menu button instead.
  const classicPhoneMenu = phoneMenu && sf?.classicPhoneMenu === true;
  // The side menu is an ordinary bar under 1024px (RAIL_HEADER_CSS), where its links need room like any other bar's.
  const railAside = useWideScreen(`(max-width:${RAIL_MIN_WIDTH - 0.02}px)`);
  const navBelow = useNavBelow(centered || market || own?.below.includes("links") ? { ...sf, navPlacement: "below" } : own ? { ...sf, navPlacement: "auto" }
    : layout === "rail" ? { ...sf, navPlacement: railAside ? "held" : "inline" } : layout === "split" ? { ...sf, navPlacement: "inline" } : splitInline || shape ? { ...sf, navPlacement: "held" } : sf, headerRowRef, navRef, placed ? JSON.stringify(placed) : "");
  // The side menu always starts with the logo at the top of the rail; the search bar keeps it on the left; Split centres it.
  const logoPosition = centered || layout === "split" ? "center" : layout === "rail" || market ? "left" : own ? phoneLogoSide(own) : shop.logoPosition;
  const navFit = useNavFit(sf, navRef, navBelow);
  const line = navLineProps(sf, navBelow, navFit);

  // "On your opening photo" (headerOnPhoto.ts): only the home page, and only while its first part is a photo.
  // "/?catalog=true" is the shop page at the home address: no opening photo there, so the header keeps its own place.
  const isHome = /^\/(en|fr)?\/?$/.test(location.pathname) && !location.search.includes("catalog=true") && sf?.showHero !== false;
  const headerScheme = elementScheme(sf, "header");
  // "Half and half" (halfLayout.ts): only a header with its name at the left can lie half on the picture, half on the page.
  const splits = logoPosition === "left" && !usesReferenceHeader(sf) && !headerScheme && !shape;
  // Edge to edge › "Home page only": every other page keeps the slim row with the name small in its middle.
  const bigName = shape !== "giant" || sf?.headerNameHomeOnly !== true || /^\/(en|fr)?\/?$/.test(location.pathname);
  const homeHalf = isHome ? halfOpening(design) : null;
  const photoInk = isHome && !usesReferenceHeader(sf) && (!shape || shape === "dock") && openingPhoto(design) && (!homeHalf || splits) ? headerOnPhoto(sf) : "";
  const pageHalf = splits && !isHome ? halfColour(design, sf, location.pathname, books as any[]) : "";
  const half = homeHalf && photoInk ? { side: homeHalf, vars: { "--half-ink": photoInk === "light" ? "var(--photo-ink, #fff)" : "var(--hdr-own)" } } : pageHalf ? { side: "left", vars: halfVars(pageHalf, sf) } : null;
  // "Solid on phones" (`phoneHeaderSolid`): the bar keeps its own colour above the photo instead of lying over it.
  const seeThrough = !shape && sf?.transparentHeader && (wide || sf?.phoneHeaderSolid !== true);
  const headerLinks = (showCatalog ? sf?.headerLinks : shop.hero?.headerLinks) || {};
  const showBag = !flags?.hideCartButton && (headerLinks.showBag ?? true);
  const showSys = flags?.hideAdminLink === false && (headerLinks.showSys ?? true);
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
  // The header sticks right under the announcement bar, however tall its words make it.
  const sticks = sf?.stickyHeader ?? true;
  // The bottom bar and the noticeboard keep a small bar on screen themselves, so the header above it scrolls away.
  const sticky = sticks && shape !== "dock" && shape !== "notice";
  const barRef = useRef<HTMLDivElement>(null);
  const barHeight = useHeight(barRef, announcementShown);
  // Edge to edge, Boxes on phones and Tabs keep only their first row: the header sticks that much higher up.
  const folds = sticky && (shape === "giant" || shape === "tabs" || (shape === "boxes" && !wide));
  const wholeHeight = useHeight(headerRef, folds), keptHeight = useHeight(keepRef, folds);
  const stickTop = barHeight - (folds && keptHeight ? Math.max(0, wholeHeight - keptHeight) : 0);
  useHeaderOffset(shape === "notice" && shapePast ? slimRef : headerRef, `${sticky}|${announcementShown}|${stickTop}|${shapePast}`);
  const revealOnScrollUp = sticky && !folds && sf?.stickyHeaderHideOnScroll === true;
  useHeaderReveal(headerRef, revealOnScrollUp);

  // A see-through header lies over the home page's first photo when that photo asks for the whole screen (Photo opening ›
  // Height). Anything else keeps its place under the header, and so does a part every page shows between the two.
  const opening = (design?.heroPage?.sections || []).find((x: any) => x?.visible !== false);
  // Two photos side by side keep a margin of their own, and the islands would hide what is at their top.
  const islandsOver = shape === "islands" && isHome && !!openingPhoto(design) && opening?.settings?.layout !== "pair";
  const overPhoto = !!photoInk || islandsOver || !!seeThrough && isHome && !isReferenceCatalog && !groupSections(design, "headerSections").length && opening?.type === "PhotoOpeningSection" && opening.settings?.height === "full" && !!opening.settings?.imageUrl && opening.settings?.layout !== "words" && opening.settings?.layout !== "pair";
  const overHeight = useHeight(headerRef, overPhoto);
  // "Colour bands" (bandLayout.ts): on a page that has a colour of its own the header takes that colour too.
  const bandColour = photoInk || usesReferenceHeader(sf) ? "" : pageColour(design, sf, location.pathname, books as any[]), bandText = bandColour && bandInk(bandColour, sf);
  const dots = sf?.headerDots === true && !minimal && (!shape || shape === "giant" || shape === "notice") ? headerDots(design) : [];
  const dotRow = dots.length > 1 && (
    <nav className="fm-hdr-dots" data-on-colour={bandColour ? "" : undefined} aria-label={getCopy(design, "navShopLabel")} data-ga-menu="categories" data-studio-target="style:header|menus:categories" data-studio-label="Colour dots">
      {dots.map((dot) => <Link key={dot.name} to={dot.path} aria-label={dot.name} title={dot.name} aria-current={location.pathname.endsWith(dot.path) ? "page" : undefined}><i style={{ background: dot.colour }} /></Link>)}
    </nav>
  );
  // See-through is for lying over a photo. Where the header has its own place, the colours picked for it show.
  const isHeaderTransparent = !islandsOver && ((seeThrough && (overPhoto || !headerScheme)) || !!photoInk) && !scrolled;

  // Style › Colour schemes › Header: while the header follows a scheme, its colours replace the header's own
  // (a transparent header stays see-through until the page scrolls). Over the opening photo it takes that photo's words' colour.
  const headerTextColor = half ? "var(--hdr-ink)" : bandText ? bandText : headerScheme && !(photoInk && isHeaderTransparent) ? "var(--text-color)" : isHeaderTransparent ? (photoInk === "light" ? "var(--photo-ink, #fff)" : photoInk ? storefrontText : (overPhoto && opening.settings.textColor) || storefrontText) : (sf?.headerColor || storefrontText);
  // On the opening photo the links take the header's words colour, not their own, or a dark menu would vanish on a dark photo.
  const linkDesign = half || bandColour || photoInk && isHeaderTransparent ? { ...sf, navLinkColor: undefined, navLinkActiveColor: undefined } : sf;
  const headerBgColor = bandColour ? bandColour : isHeaderTransparent ? "transparent" : headerScheme ? "var(--bg-color)" : (sf?.headerBg || see(storefrontBg, (sf?.headerStyle || "minimal") === "full" ? "f5" : "b3"));
  // Boxes, Tabs and Islands stand on the page's colour in their own; the others take it.
  const solid = shape && (shape === "boxes" || shape === "tabs" || shape === "islands") ? "" : bandColour;
  const ownInk = headerScheme ? "var(--text-color)" : sf?.headerColor || storefrontText;
  const shapeBg = solid || (headerScheme ? "var(--bg-color)" : sf?.headerBg || storefrontBg), shapeInk = solid ? bandText || ownInk : ownInk;
  const headerBorderColor = bandColour || isHeaderTransparent ? "transparent" : sf?.headerLineColor ? String(sf.headerLineColor) : headerScheme ? "var(--border-color)" : see(sf?.headerColor || storefrontText, "1a");
  // A category is current when it is picked in place, or when its page is on screen.
  const activeName = typeof activeCategory === "string" ? activeCategory : activeCategory?.name;
  // The home page starts on the first category; a tab or box of its own only lights up on that category's page.
  const isHere = (name: string) => (pick && !(shape && !/\/collections\//.test(location.pathname)) ? activeName === name : location.pathname.endsWith(collectionPath(name)));
  const picks = (category: any) => (pick ? () => pick(category) : undefined);
  // Style › Header layout › "Float the header as a rounded bar" (see the page header above); never over a see-through
  // or masthead header.
  const floatingHeader = !shape && sf?.headerFloating === true && !isHeaderTransparent && !isReferenceCatalog;

  // Studio › Header and menu › Menu links: one list in the owner's order, own links and all (`navOneList`).
  const oneList = design?.navOneList === true;
  const linksHidden = sf?.hideMenuLinks === true;
  const primaryNav = headerNav({ ...sf, navOrder }, categories, pages || [], getCopy(design, "navShopLabel")).primary;
  // A menu that opens with photos: a category's own picture, else its first product's; a product's first photo.
  const categoryPhoto = (c: any): string | undefined => c?.imageUrl || catImages.get(nameOf(c).trim().toLowerCase());
  const photoOf = (to: string) => {
    const [, kind, slug] = /^\/(collections|books|products)\/([^/?#]+)/.exec(to) || [];
    if (kind !== "collections") return slug ? (books as any[]).find((b) => b.slug === slug || b.id === slug)?.photos?.[0]?.url : undefined;
    if (slug === "all") return (books as any[]).find((b) => b.photos?.[0]?.url)?.photos[0].url;
    const category = categories.find((c: any) => slugify(nameOf(c)) === slug);
    return category && categoryPhoto(category);
  };
  const barOf = (items: typeof primaryNav, ref: typeof navRef, plain = false, shaped?: Parameters<typeof CategoryBar>[0]["shaped"]) => (
    <CategoryBar
      shaped={shaped}
      plain={plain}
      navRef={ref}
      items={items}
      design={linkDesign}
      copyDesign={design}
      color={shaped ? shapeInk : headerTextColor}
      line={line}
      stickers={stickers && !shaped}
      activeLink={location.pathname}
      photoOf={photoOf}
      pageTarget={(item) => ({ key: item.key, label: item.label, to: `/page/${item.page.slug}`, active: location.pathname.endsWith(`/page/${item.page.slug}`) })}
      categoryTarget={(item) => ({ key: item.key, label: item.label, to: collectionPath(nameOf(item.category)), active: isHere(nameOf(item.category)), onSelect: picks(item.category), imageUrl: catImages.get(nameOf(item.category).trim().toLowerCase()) })}
      childTarget={(k) => ({ key: `cat:${k.id}`, label: navWord(k), to: collectionPath(k.name), active: isHere(k.name), onSelect: picks(categories.find((c: any) => c.id === k.id) || k), photo: k.navImage || categoryPhoto(k), imageUrl: catImages.get(String(k.name || "").trim().toLowerCase()) })}
    />
  );
  const navBar = !shape && barOf(primaryNav, navRef);
  const toneDesign = { ...sf, categories };
  const shapeNav = (items: typeof primaryNav, className: string, name?: string, many?: boolean) => barOf(items, navRef, false, { className, name, many,
    look: (item, active, tint) => shapeLinkStyle(solid ? linkDesign : sf, active, tint, shape && (shape !== "tabs" || className === "fm-hx-tabs") ? linkTone(shape, toneDesign, item, active, bandColour) : undefined) });
  // Style › Header layout › links on both sides of a centred logo: the first half sits left, the rest right (computers).
  const around = aroundLogo(sf, logoPosition, minimal, navBelow, primaryNav);
  // Style › Navigation › "Links in the middle": a left logo, the links centred between it and the icons (Slow Season).
  const linksMiddle = sf?.navCentred === true && logoPosition === "left" && !minimal;
  const ownLogo = half || bandColour || headerScheme || (isHeaderTransparent && (photoInk === "light" || (overPhoto && opening.settings.textColor))) ? { ...shop.logoDesign, logoColor: undefined } : shop.logoDesign;
  const logo = (
    <Link to="/" state={HOME_LINK_STATE} style={{ color: headerTextColor }} data-hdr-fixed className="min-w-0 md:shrink-0 text-xs tracking-[0.3em] font-semibold hover:opacity-80 transition-opacity flex items-center">
      <span className="min-w-0" data-studio-target="style:logo" data-studio-label="Logo"><LogoMark design={ownLogo} /></span>
    </Link>
  );
  const bookButton = (
    <Link
      to="/book"
      data-header-book
      className={`fm-hdr-book flex shrink-0 items-center whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02] store-btn-primary ${buttonShadow ? "shadow-lg" : ""} ${stickers ? "fm-sticker-pill" : ""}`}
      style={{
        backgroundColor: buttonStyle === "solid" ? buttonBg : openFace(sf),
        color: buttonStyle === "solid" ? buttonText : buttonBg,
        border: buttonStyle !== "solid" ? openEdge(sf, buttonBg) : "none",
        borderRadius: buttonRadius,
        ...(stickers ? { borderRadius: pillRadius(sf?.navPillRadius), transform: "rotate(-2deg)" } : {}),
      }}
    >
      <span className={`text-[10px] tracking-[0.2em] font-semibold ${buttonUppercase ? "uppercase" : ""}`}>{getCopy(design, "bookTimeNavLink")}</span>
    </Link>
  );
  // An empty bag shows Style › Header › "Empty-bag amount": a number is shown as a price, anything else as typed.
  const placeholder = sf?.catalogCartTotalPlaceholder;
  const cartAmount = cartTotal > 0 ? formatPrice(cartTotal)
    : placeholder != null && String(placeholder).trim() !== "" && !Number.isFinite(Number(placeholder)) ? String(placeholder) : formatPrice(Number(placeholder ?? 0));

  const bagButton = showBag && (
    <button
      onClick={() => setIsCartOpen(true)}
      data-studio-target="style:header|copy:Header" data-studio-label="Header bag"
      className={`fm-hdr-cart group flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2 transition-all hover:scale-[1.02] store-btn-primary ${buttonShadow ? "shadow-lg" : ""} ${stickers ? "fm-sticker-pill" : ""}`}
      style={{
        backgroundColor: buttonStyle === "solid" ? buttonBg : openFace(sf),
        color: buttonStyle === "solid" ? buttonText : buttonBg,
        border: buttonStyle !== "solid" ? openEdge(sf, buttonBg) : "none",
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
  );
  const piece = (id: PlacedPiece | "admin") => id === "logo" ? <Fragment key={id}>{logo}</Fragment>
    : id === "search" && search === "box" ? <HeaderSearchBox key={id} design={flags} copyDesign={design} onSearch={onSearch} />
    : <HeaderActions key={id} only={id} flags={flags} copyDesign={design} color={headerTextColor} search={search} onSearch={onSearch}
      wishlistCount={wishlistCount} showAdmin={showSys} bookButton={bookButton} cartButton={bagButton} />;
  /** One spot of "Your own": the links on their own, the pieces between them side by side (measured together, headerNav.ts). */
  const spot = (ids: (PlacedPiece | "admin")[], links: ReactNode) => {
    const at = ids.indexOf("links");
    const group = (list: typeof ids, key: string) => list.length > 0 && <div key={key} data-hdr-fixed data-studio-target="style:header|copy:Header" data-studio-label="Header icons & cart"
      className="flex min-w-0 shrink-0 items-center gap-3 empty:hidden lg:gap-5">{list.map(piece)}</div>;
    return at < 0 ? group(ids, "all") : <>{group(ids.slice(0, at), "before")}{links}{group(ids.slice(at + 1), "after")}</>;
  };

  return (
    <>
      {stickers && <style>{STICKER_PILL_CSS}</style>}
      {revealOnScrollUp && <style>{HEADER_REVEAL_CSS}</style>}
      {layout === "rail" && <style>{RAIL_HEADER_CSS}</style>}
      {market && <style>{MARKET_HEADER_CSS}</style>}
      {layout === "shelf" && <style>{SHELF_HEADER_CSS}</style>}
      {search === "box" && <style>{SEARCH_BOX_CSS}</style>}
      {placed && search === "box" && <style>{OWN_HEADER_CSS}</style>}
      <AnnouncementBar barRef={barRef} design={sf} copyDesign={design} show={showAnnouncement} fallback={shop.announcement} />
      <header
        data-section="navigation"
        data-hdr-past={shape && (shapePast || !bigName) ? "" : undefined}
        data-hdr-layout={layout}
        data-hdr-search={search}
        data-phone-name={logoPosition === "center" && sf?.phoneNameSide === "left" ? "left" : undefined}
        data-studio-target="style:header|menus:header-order|copy:Header" data-studio-label="Header"
        ref={headerRef}
        data-fm-header=""
        data-hdr-over={overPhoto ? (photoInk || islandsOver ? "photo" : "") : undefined}
        data-hdr-ink={isHeaderTransparent && photoInk ? photoInk : undefined}
        className={`${half ? "fm-hdr-half " : ""}${sticky ? "sticky" : "relative"} top-0 z-50 transition-all duration-500 ${isHeaderTransparent ? "border-transparent" : isReferenceCatalog ? "" : shape ? (shape !== "giant" && shape !== "notice" || sf?.hideHeaderLine === true ? "" : "border-b") : sf?.hideHeaderLine === true ? "backdrop-blur-xl" : "backdrop-blur-xl border-b"}`}
        data-hdr-half={half ? half.side : undefined}
        data-hdr-floating={floatingHeader ? "" : undefined}
        style={{ ...(half ? { "--hdr-own": sf?.headerColor || storefrontText, ...Object.fromEntries(Object.entries(half.vars).map(([k, v]) => [k === "--half" ? "--half-first" : "--half-ink-first", v])) } as CSSProperties : {}), ...(sticky && stickTop ? { top: stickTop } : {}),
          // On an opening photo the bottom bar's name takes the ink picked for that photo; the bar keeps its own.
          ...(shape === "dock" && photoInk && isHeaderTransparent ? { "--hx-top": headerTextColor } : {}),
          ...(shape ? shapeVars({ shape, design: sf, bg: shapeBg, ink: shapeInk, line: sf?.hideHeaderLine === true && shape !== "boxes" ? shapeBg : String(sf?.headerLineColor || shapeInk), hair: headerBorderColor,
            button: { bg: buttonStyle === "solid" ? buttonBg : openFace(sf), ink: buttonStyle === "solid" ? buttonText : buttonBg, radius: buttonRadius } }) : {}), ...(overPhoto && overHeight ? { marginBottom: -overHeight } : {}), transitionProperty: "color, background-color, border-color, transform, opacity", backgroundColor: floatingHeader ? "transparent" : shape === "islands" ? (overPhoto || scrolled ? "transparent" : bandColour || "transparent") : shape && !isHeaderTransparent ? shapeBg : headerBgColor, color: half ? undefined : headerTextColor, borderColor: half ? "transparent" : floatingHeader ? "transparent" : headerBorderColor }}
      >
        {shape ? (
          <HeaderShapes shape={shape} bigName={bigName} design={design} sf={sf} logo={ownLogo} items={shapeLinks(shape, sf, headerNav({ ...sf, navOrder }, categories, pages || [], getCopy(design, "navShopLabel")), categories)} nav={shapeNav}
            search={search === "box" && <HeaderSearchBox design={flags} copyDesign={design} onSearch={onSearch} />}
            actions={<HeaderActions flags={flags} copyDesign={design} color="inherit" search={search} onSearch={onSearch} wishlistCount={wishlistCount} showAdmin={showSys} cartButton={null} bookButton={bookButton} />}
            menu={<MobileStorefrontNav design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} everywhere asWord />}
            showBag={showBag} bagLabel={bagLabel} sticky={sticks} above={barHeight} keepRef={keepRef} slimRef={slimRef} onPast={setShapePast} under={dotRow} />
        ) : isReferenceCatalog ? (
          <div className="fm-hdr-in mx-auto px-6 py-6" style={{ maxWidth: headerMaxWidth, color: headerTextColor }}>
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
                  data-studio-target="style:header|copy:Header" data-studio-label="Header bag"
                  className={`fm-hdr-word flex shrink-0 items-center gap-2 pt-1 text-lg md:text-2xl font-black leading-none whitespace-nowrap hover:opacity-70 transition-opacity ${shop.logoPosition === "center" ? "absolute right-0 top-0" : shop.logoPosition === "right" ? "" : "ml-auto"}`}
                  style={{ color: headerTextColor }}
                >
                  <ShoppingCart size={28} strokeWidth={2.4} />
                  <span>{cartCount}</span>
                  <span aria-hidden="true" className="font-light">|</span>
                  <span>{cartAmount}</span>
                  <span className="sr-only">{getCopy(design, "ariaCart")}</span>
                </button>
              )}
              {classicPhoneMenu && <PhoneHeaderMenu design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} />}
            </div>
            <div className="mt-6" style={{ borderTop: `${headerRuleWidth}px solid ${sf?.headerLineColor || (!headerScheme && sf?.borderColor) || headerBorderColor || "#B1B1AA"}` }} />
            <div data-studio-target="menus:header-order|menus:categories|style:navlinks" data-studio-label="Category bar" data-ga-menu="categories" className={`fm-ref-catbar py-5 flex-wrap items-center text-base font-black ${classicPhoneMenu ? "hidden md:flex" : "flex"}`} style={{ rowGap: 12 }}>
              {oneList && barOf(primaryNav, navRef, true)}
              {!oneList && !linksHidden && referenceNavCategories(categories, sf).map((cat: any, index: number) => {
                const catName = typeof cat === "string" ? cat : cat.name;
                const isActive = isHere(catName);
                const subs = childCategories(cat, categories).filter((k: any) => k.showInNav !== false);
                if (subs.length > 0) {
                  const branchActive = isActive || subs.some((k: any) => isHere(k.name));
                  return (
                    <NavDropdown
                      key={catName}
                      design={sf}
                      copyDesign={design}
                      studioTarget={false}
                      label={catName}
                      linkStyle={{ color: headerTextColor, fontSize: "inherit", fontWeight: "inherit", opacity: branchActive ? 1 : 0.7, ...ownNavLinkStyle(sf, branchActive), ...(stickers ? stickerPillStyle(sf, index, branchActive) : {}) }}
                      className={`hover:!opacity-100${stickers ? " fm-sticker-pill" : ""}`}
                      all={{ key: `${catName}:all`, label: catName, to: collectionPath(catName), active: isActive, onSelect: picks(cat) }}
                      entries={subs.map((k: any) => ({ key: `cat:${k.id}`, label: k.name, to: collectionPath(k.name), active: isHere(k.name), onSelect: picks(categories.find((c: any) => c.id === k.id) || k), photo: k.navImage || categoryPhoto(k), imageUrl: catImages.get(String(k.name || "").trim().toLowerCase()) }))}
                    />
                  );
                }
                return (
                  <NavEntry key={catName} target={{ key: catName, label: catName, to: collectionPath(catName), active: isActive, onSelect: picks(cat) }}
                    className={`${isActive ? "opacity-100" : "opacity-70 hover:opacity-100"}${stickers ? " fm-sticker-pill" : ""}`}
                    style={{ ...ownNavLinkStyle(sf, isActive), ...(stickers ? stickerPillStyle(sf, index, isActive) : {}) }} />
                );
              })}
              {!oneList && !linksHidden && splitNavigation(navItems, sf).primary.filter(item => item.kind === "page").map((item: any) => item.page).map((page: any) => (
                <Link key={page.id} to={`/page/${page.slug}`} className="hover:opacity-70 transition-opacity" style={ownNavLinkStyle(sf, location.pathname.endsWith(`/page/${page.slug}`))}>{page.title}</Link>
              ))}
              {/* Menus › Header menu: the same links the Modern and page headers show. */}
              {!oneList && !linksHidden && sf?.menus?.header?.length > 0 && <StoreMenu items={sf.menus.header} design={sf} />}
              {!flags?.hideHeaderSearch && search === "word" && <button onClick={onSearch} data-studio-target="style:header|copy:Header" data-studio-label="Header search" className="hover:opacity-70 transition-opacity" style={oneList ? { textTransform: "inherit", ...ownNavLinkStyle(sf, false) } : undefined}><span data-studio-copy="navSearch">{getCopy(design, "navSearch")}</span></button>}
              {showSys && (
                <Link to="/admin" className="hover:opacity-100 transition-opacity opacity-70"><span data-studio-copy="navAdmin">{getCopy(design, "navAdmin")}</span></Link>
              )}
              {showBag && cartPlacement === "nav-end" && (
                <button onClick={() => setIsCartOpen(true)} aria-label={getCopy(design, "ariaCart")} data-studio-target="style:header|copy:Header" data-studio-label="Header bag" className="fm-hdr-word hover:opacity-70 transition-opacity">
                  {cartCount} | {cartAmount}
                </button>
              )}
              {/* The rest of what the owner put in the header, at the end of the bar (computers; phones have it in their menu). */}
              {wide && <div data-hdr-fixed data-studio-target="style:header|copy:Header" data-studio-label="Header icons & cart" className="ml-auto hidden items-center gap-4 text-xs font-semibold md:flex">
                {search === "box" && <HeaderSearchBox design={flags} copyDesign={design} onSearch={onSearch} />}
                <HeaderActions flags={flags} copyDesign={design} color={headerTextColor} search={search === "word" ? null : search} onSearch={onSearch}
                  wishlistCount={wishlistCount} showAdmin={false} cartButton={null} bookButton={bookButton} />
              </div>}
            </div>
            <div className={classicPhoneMenu ? "hidden md:block" : undefined} style={{ borderTop: `${headerRuleWidth}px solid ${sf?.headerLineColor || (!headerScheme && sf?.borderColor) || headerBorderColor || "#B1B1AA"}` }} />
          </div>
        ) : placed ? (
          <div key="own" ref={headerRowRef} data-hdr-own="" className={`fm-hdr-row mx-auto items-center gap-8 px-6 py-4 ${placed.middle.length ? "grid grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)]" : "flex justify-between"}`}
            style={{ maxWidth, ...(floatingHeader ? { backgroundColor: headerBgColor } : {}) }}>
            {(["left", "middle", "right"] as const).map((at) => (placed.middle.length || at !== "middle") && (
              <div key={at} data-hdr-spot={at} className={`flex min-w-0 items-center gap-6 lg:gap-10 ${at === "right" ? "justify-end" : at === "middle" ? "justify-center" : ""}`}>
                {spot(at === "right" ? ["admin", ...placed.right] : placed[at], !navBelow && navBar)}
              </div>
            ))}
          </div>
        ) : (
          <div ref={headerRowRef} className={`fm-hdr-row mx-auto px-6 py-4 items-center gap-4 ${around ? "grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]" : logoPosition === "center" ? "grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[1fr_auto_1fr]" : linksMiddle ? "grid grid-cols-[1fr_auto_1fr]" : "flex flex-nowrap justify-between"}`} style={{ maxWidth, ...(floatingHeader ? { backgroundColor: headerBgColor } : {}) }}>
            <div className={`flex min-w-0 items-center ${phoneMenu ? "gap-3" : "gap-8"} md:gap-12 flex-1 ${logoPosition === "center" ? "" : "flex-initial"}`}>
              {minimal && <MobileStorefrontNav design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} everywhere />}
              {phoneMenu && !phoneMenuWord(sf) && <PhoneHeaderMenu design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} />}
              {logoPosition === "left" && logo}
              {around ? barOf(around.left, navRef) : !navBelow && !minimal && !linksMiddle && navBar}
            </div>
            {linksMiddle && <div className="flex min-w-0 justify-center">{!navBelow && navBar}</div>}
            {/* On phones the middle column takes the room left between the menu and the icons, so a long name wraps there
                instead of running under them; computers keep the logo exactly centred. */}
            {logoPosition === "center" && <div className={`${around ? "" : "flex-1 "}flex min-w-0 justify-center text-center`}>{logo}</div>}
            {boxInRow && <HeaderSearchBox design={flags} copyDesign={design} onSearch={onSearch} />}
            <div data-hdr-fixed data-studio-target="style:header|copy:Header" data-studio-label="Header icons & cart" className={`flex shrink-0 flex-nowrap gap-2 sm:gap-6 md:gap-8 items-center flex-1 justify-end ${logoPosition === "right" ? "flex-initial" : ""}`}>
              {logoPosition === "right" && logo}
              {around && <div className="mr-auto hidden md:block md:pl-10">{barOf(around.right, navRightRef)}</div>}
              {!oneList && !linksHidden && sf?.menus?.header?.length > 0 && (
                <div className="mr-2" style={{ color: headerTextColor }}><StoreMenu items={sf.menus.header} design={linkDesign} /></div>
              )}
              {search === "box" && !boxInRow && <HeaderSearchBox design={flags} copyDesign={design} onSearch={onSearch} />}
              <HeaderActions
                flags={flags}
                copyDesign={design}
                color={headerTextColor}
                search={search}
                onSearch={onSearch}
                wishlistCount={wishlistCount}
                showAdmin={showSys}
                bookButton={bookButton}
                cartButton={bagButton}
              />
              {phoneMenu && phoneMenuWord(sf) && <PhoneHeaderMenu design={design} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} />}
            </div>
          </div>
        )}
        {placed && (placed.below.some((id) => id !== "links") || (navBelow && primaryNav.length > 0)) && (
          <div className="border-t" style={{ borderColor: headerBorderColor }} data-hdr-spot="below">
            <div className={`fm-hdr-in mx-auto flex items-center gap-8 px-6 ${placed.middle.includes("logo") ? "justify-center" : ""}`} style={{ maxWidth }}>
              {spot(placed.below.includes("links") ? placed.below : [...placed.below, "links"], navBelow && <div className="min-w-0 max-w-full">{navBar}</div>)}
            </div>
          </div>
        )}
        {!shape && !placed && !isReferenceCatalog && navBelow && !minimal && (
          <div className={`border-t${phoneMenu ? " max-md:hidden" : ""}`} style={{ borderColor: headerBorderColor }}>
            <div className={`fm-hdr-in mx-auto px-6${centered || layout === "split" ? " flex justify-center" : ""}`} style={{ maxWidth }}>{navBar}</div>
          </div>
        )}
        {!shape && dotRow}
        {!minimal && !shape && <MobileStorefrontNav design={linkDesign === sf ? design : { ...design, navLinkColor: undefined, navLinkActiveColor: undefined, headerColor: headerTextColor, storefront: { ...design?.storefront, navLinkColor: undefined, navLinkActiveColor: undefined, headerColor: headerTextColor } }} pages={pages || []} onSearch={onSearch} showThemeToggle={!flags?.hideThemeToggle} />}
        {!shape && <SecondaryStorefrontNav design={design} pages={pages || []} />}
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
