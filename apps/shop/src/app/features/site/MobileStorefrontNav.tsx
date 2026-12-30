import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Menu as MenuIcon, Minus, Plus, X } from "lucide-react";
import { signInClick } from "./account/openSignIn";
import { accountsEnabled } from "./customerAccounts";
import { Link, useLocation } from "react-router";
import { navActiveColor } from "./headerNav";
import { NavDropdown } from "./NavDropdown";
import { elementScheme } from "./colorSchemes";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { isBilingual } from "./shopLanguage";
import { CurrencySelector } from "../../CurrencyContext";
import { bookingsLinkShown, useBookingsLive } from "./bookingsLive";
import { eventsLinkShown, useEventsLive } from "./eventsLive";
import { classesLinkShown, useClassesLive } from "./classesLive";
import { supportLinkShown, useGivingLive } from "./supportLive";
import { headerButtonTo } from "./headerPieces";
import { SmartLink } from "./SmartLink";
import { catName, headerNav, navWord, type NavItem } from "./navItems";
import { resolveHref, type MenuItem } from "./storeMenu";
import { getCopy } from "./storeCopy";
import { layerDesign } from "./designModel";
import { drawingIn, ShopDrawing } from "./shopDrawing";
import { footerPhoto } from "./footerStyle";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { LogoPicture } from "../../components/LogoMark";
import { useCart } from "../../CartContext";
import { useStudioOverlay } from "./studioOverlay";
import { ThemeToggle } from "../../components/theme/ThemeToggle";
import { useShopSocial } from "./shopSocial";
import type { SocialLink } from "./socialAccounts";

export function MobileStorefrontNav({ design, pages, onSearch, showThemeToggle = false, everywhere = false, asWord = false }: { design: any; pages: any[]; onSearch: () => void; showThemeToggle?: boolean; everywhere?: boolean; /** The button is the word alone, in the type of the header around it (headerShapes.ts). */ asWord?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const { pathname } = useLocation();
  const bookings = useBookingsLive();
  const events = useEventsLive();
  const classes = useClassesLive();
  const giving = useGivingLive();
  const social = useShopSocial();
  // A tap or click outside the open menu closes it (like the category drop-downs).
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  // The designer opens it in its phone picture, so the owner sees the menu while shaping it.
  useStudioOverlay("menu", open => { if (ref.current) ref.current.open = open; });
  const d = { ...design, ...design?.storefront };
  const close = () => { if (ref.current) ref.current.open = false; };
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  if (d.showMobileNavigation === false && !everywhere) return null;
  const groups = headerNav(d, d.categories || [], pages, getCopy(design, "navShopLabel"), undefined, true);
  const primary = groups.primary;
  const linkClass = "block min-h-11 px-6 py-3 hover:opacity-70";
  // The link for the page on screen wears Style › Navigation links › "Current page link color".
  const here = (to: string): { "aria-current"?: "page"; style?: CSSProperties } => pathname.endsWith(to) ? { "aria-current": "page", style: { color: navActiveColor(d) } } : {};
  // Style › Header layout › "Phone navigation style": tabs across the top (default) or the drop-down menu.
  // Header layout › Minimal: the Menu button holds every link on every screen size.
  const menuSocial = d.showSocialInMobileMenu !== false ? social : [];
  // "Menu button beside the name": the header draws this menu itself (PhoneHeaderMenu), so nothing below the header row.
  if (!everywhere && mobileNavStyle(d) === "icon") return null;
  if (!everywhere && mobileNavStyle(d) === "tabs") return <MobileNavTabs design={design} d={d} groups={groups} bookings={bookings} showThemeToggle={showThemeToggle} pathname={pathname} slug={slug} social={menuSocial} />;
  // The menu's links, drawn by the drop-down and by the full-screen panel (`big` for the main links in the panel).
  const links = (close: () => void, big?: BigLink) => { const rest = big?.every ? { className: big.className, style: big.style } : { className: linkClass }; return <>
    {primary.map(item => {
      const to = itemPath(item, slug); const own = here(to);
      const main = <SmartLink newTab className={big?.className || linkClass} onClick={close} to={to} {...own} style={{ ...big?.style, ...own.style }}>{item.label}</SmartLink>;
      const subs = subLinks(item, slug).map(c => <SmartLink newTab key={c.key} className={`${linkClass} pl-10`} onClick={close} to={c.to} {...here(c.to)}>{c.label}</SmartLink>);
      // Style › Header & announcement bar › "Phone menu: sub-categories fold under a +": the category's own link, and a + that shows its sub-categories.
      if (d.phoneMenuFoldSubs === true && subs.length > 0) return <FoldItem key={item.key} design={design} label={item.label} main={main} subs={subs} startOpen={subs.some(s => s.props["aria-current"])} />;
      return <div key={item.key}>{main}{subs}</div>;
    })}
    {d.showSecondaryNavigation !== false && groups.secondary.length > 0 && <div role="group" aria-label={getCopy(design, "secondaryNavigationAria")} className="border-t border-current/20" data-studio-target="menus:header-order|style:header|copy:Header" data-studio-label="Publisher navigation">
      {groups.secondary.map(item => item.kind === "page" && <Link key={item.key} className={linkClass} onClick={close} to={`/page/${item.page.slug}`} {...here(`/page/${item.page.slug}`)}>{item.label}</Link>)}
    </div>}
    {/* In the panel the rest sit in a quieter list under a rule; the bookings link stays big (it is a services shop's main door). */}
    {big && !big.every && <hr className="mx-6 my-3 border-current/15" />}
    {bookingsLinkShown(bookings, d) && big && <Link className={big.className} style={big.style} onClick={close} to="/book" {...here("/book")}>{getCopy(design, "bookTimeNavLink")}</Link>}
    {!d.hideHeaderSearch && <button {...rest} className={`${rest.className} text-left`} onClick={() => { close(); onSearch(); }}>{getCopy(design, "navSearch")}</button>}
    {bookingsLinkShown(bookings, d) && !big && <Link className={linkClass} onClick={close} to="/book" {...here("/book")}>{getCopy(design, "bookTimeNavLink")}</Link>}
    {eventsLinkShown(events, d) && <Link {...rest} onClick={close} to="/events" {...here("/events")}>{getCopy(design, "eventsNavLink")}</Link>}
    {classesLinkShown(classes, d) && <Link {...rest} onClick={close} to="/classes" {...here("/classes")}>{getCopy(design, "classesNavLink")}</Link>}
    {supportLinkShown(giving, d) && <Link {...rest} onClick={close} to="/support" {...here("/support")}>{getCopy(design, "supportNavLink")}</Link>}
    {headerButtonTo(d) && <SmartLink className={big?.className || linkClass} style={big?.style} onClick={close} to={headerButtonTo(d)}>{getCopy(design, "headerButtonLabel")}</SmartLink>}
    {!d.hideHeaderWishlist && <Link {...rest} onClick={close} to="/wishlist">{getCopy(design, "ariaWishlist")}</Link>}
    {!d.hideHeaderAccount && accountsEnabled(design) && <Link {...rest} onClick={e => { close(); signInClick(e); }} to="/account">{getCopy(design, "ariaAccount")}</Link>}
    {isBilingual(design) && <div className="flex px-6 py-3 [&_select]:-my-3 [&_select]:py-3"><LanguageSwitcher design={design} /></div>}
    {!d.hideCurrencySelector && <div className="px-6 py-3 [&_select]:-my-3 [&_select]:py-3"><CurrencySelector label={getCopy(design, "currencyLabel")} ariaLabel={getCopy(design, "ariaCurrency")} /></div>}
    {showThemeToggle && <div className="px-6 py-3"><ThemeToggle label={getCopy(design, "ariaThemeToggle")} /></div>}
    {menuSocial.length > 0 && <MenuSocial design={design} links={menuSocial} />}
  </>; };
  // Style › Header layout › "Menu button opens a full-screen panel": the whole screen, big links (Shopify and
  // Squarespace phone menus), instead of the small box under the button.
  if (everywhere && d.phoneMenuFullScreen === true) return <PhonePanelMenu design={design} links={links} asWord={asWord} />;
  return <details ref={ref} className={everywhere ? "relative shrink-0" : "md:hidden"} data-ga-menu="phone" data-studio-target="style:header|menus:categories|copy:Header" data-studio-label="Mobile navigation"
    onKeyDown={e => { if (e.key === "Escape") { close(); ref.current?.querySelector("summary")?.focus(); } }}>
    <summary className={asWord ? "flex min-h-11 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden" : everywhere ? "flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] [&::-webkit-details-marker]:hidden" : "min-h-11 cursor-pointer px-6 py-3 font-semibold"}>
      {everywhere && !asWord && <MenuIcon size={18} aria-hidden="true" />}{everywhere && !asWord ? <span className="max-md:sr-only">{getCopy(design, "navMenu")}</span> : getCopy(design, "navMenu")}
    </summary>
    <nav aria-label={getCopy(design, "ariaMainNavigation")} className={everywhere ? "absolute left-0 top-full z-50 mt-2 w-72 max-w-[85vw] border border-current/20 pb-4 shadow-lg" : "border-t border-current/20 pb-4"}
      style={everywhere ? { backgroundColor: "var(--bg-color, var(--background))" } : undefined}>
      {links(close)}
    </nav>
  </details>;
}

const PANEL_CSS = `@media (prefers-reduced-motion: no-preference){.fm-menu-panel{animation:fm-menu-panel-in .28s cubic-bezier(.2,.7,.2,1)}}
@keyframes fm-menu-panel-in{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}`;

/** Style › Header › the drawing in the full-screen phone menu: its width and the side it stands on. Unset draws it large in the right corner. */
function menuDrawingStyle(d: any): CSSProperties {
  const width = Number(d.phoneMenuDrawingSize) || 0, side = d.phoneMenuDrawingSide;
  if (!width && !side) return {};
  return { ...(width ? { width: `min(${Math.max(60, Math.min(500, width))}px, 95vw)`, bottom: side === "middle" ? 0 : 28 } : {}),
    ...(side === "left" ? { right: "auto", left: "var(--page-side, 20px)" } : side === "middle" ? { right: "auto", left: "50%", transform: "translateX(-50%)", bottom: 0 } : width ? { right: "var(--page-side, 20px)" } : {}) };
}

/** A main link in the full-screen menu; `every` gives search, the saved list and sign-in the same size as the pages. */
type BigLink = { className: string; style: CSSProperties; every?: boolean };

/**
 * The full-screen phone menu. It sits on the page itself (a portal): the header's blur would otherwise squeeze a
 * fixed panel into the header's own box. The page behind stops scrolling while it is open.
 */
function PhonePanelMenu({ design, links, asWord = false }: { asWord?: boolean; design: any; links: (close: () => void, big?: BigLink) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); button.current?.focus(); };
  // Studio's page structure opens it in the phone preview so the owner can see and style it.
  useStudioOverlay("menu", setOpen);
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Opened by the designer, the keyboard stays where the owner is typing.
    if ((window as any).__studioOpenOverlay !== "menu") panel.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => { document.body.style.overflow = before; };
  }, [open]);
  const d = layerDesign(design, design?.storefront);
  // Style › Header layout › the full-screen menu's own choices (24 December 2026): the button as a word, larger links, the
  // footer's colours, your drawing in its corner.
  const word = phoneMenuWord(d), plainButton = asWord || word;
  const size = Number(d.phoneMenuLinkSize) || 0;
  const asFooter = d.phoneMenuFooterColours === true;
  const drawing = drawingIn(d, "phoneMenuDrawing");
  const photo = asFooter ? footerPhoto(design) : null;
  const { cartCount, setIsCartOpen } = useCart();
  const big: BigLink = { every: word && size > 0, className: `block min-h-12 px-6 ${size ? "" : "py-2.5 text-[1.75rem] leading-tight"} hover:opacity-70`, style: { fontFamily: "var(--heading-font, inherit)", paddingInline: "var(--page-side, 24px)", ...(size ? { fontSize: size, lineHeight: 1.18, letterSpacing: "-.035em", fontWeight: "var(--rp-heading-weight, 600)" as any } : {}) } };
  return <div className="relative shrink-0" data-ga-menu="phone" data-studio-target="style:header|menus:categories|copy:Header" data-studio-label="Mobile navigation">
    <button ref={button} type="button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}
      className={plainButton ? "fm-hdr-word flex min-h-11 cursor-pointer items-center text-[length:inherit]" : "flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em]"}>
      {!plainButton && <MenuIcon size={18} aria-hidden="true" />}<span className={plainButton ? "" : "max-md:sr-only"}>{getCopy(design, "navMenu")}</span>
    </button>
    {open && typeof document !== "undefined" && createPortal(
      <div ref={panel} role="dialog" aria-modal="true" aria-label={getCopy(design, "navMenu")} data-fm-store="" data-plain={word && size ? "" : undefined}
        className="fm-menu-panel fixed inset-0 z-[80] flex flex-col overflow-y-auto"
        style={{ backgroundColor: (asFooter && design?.footerBg) || "var(--bg-color, var(--background))", color: (asFooter && design?.footerTextColor) || "var(--text-color, var(--text))", fontFamily: "var(--body-font, inherit)" }}
        onKeyDown={e => {
          if (e.key === "Escape") return close();
          // Tab stays inside the open panel (it covers the page).
          if (e.key !== "Tab") return;
          const stops = [...(panel.current?.querySelectorAll<HTMLElement>("a[href], button, select") || [])];
          const [first, last] = [stops[0], stops[stops.length - 1]];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }}>
        <style>{PANEL_CSS}</style>
        {photo && <div className="fm-menu-photo" style={{ "--fm-menu-shade": design?.footerBg || "var(--bg-color)", "--fm-menu-shade-by": photo.shade } as CSSProperties}><ResponsiveImage src={photo.url} media={design?.footerPhotoUrl__media} alt="" decoding="async" sizes="100vw" /></div>}
        {drawing && <ShopDrawing design={d} className="fm-menu-drawing" style={menuDrawingStyle(d)} />}
        {word ? (
          <div className="fm-hdr-row relative z-[1] flex min-h-16 items-center justify-between gap-4 px-6">
            <Link to="/" onClick={close} className="fm-menu-name min-w-0 truncate" style={Number(design?.wordmarkSizePhone) > 0 ? { "--fm-word-phone": `${Number(design.wordmarkSizePhone)}px` } as CSSProperties : undefined}><LogoPicture design={design} plain={asFooter} />{getCopy(design, "siteName")}</Link>
            <span className="flex shrink-0 items-center gap-6">
              {d.hideCartButton !== true && <button type="button" className="fm-hdr-word min-h-11" onClick={() => { setOpen(false); setIsCartOpen(true); }}>{getCopy(design, "cartLabel")} <span translate="no">({cartCount})</span></button>}
              <button type="button" className="fm-hdr-word min-h-11" onClick={close}>{getCopy(design, "navMenuCloseWord")}</button>
            </span>
          </div>
        ) : <div className="flex min-h-16 items-center justify-between gap-4 border-b border-current/15 pl-6 pr-3">
          <span className="min-w-0 truncate text-sm font-semibold uppercase tracking-[0.2em]" style={{ fontFamily: "var(--heading-font, inherit)" }}>{getCopy(design, "siteName")}</span>
          <button type="button" onClick={close} aria-label={getCopy(design, "navMenuClose")} className="inline-flex h-11 w-11 items-center justify-center hover:opacity-70">
            <X size={22} aria-hidden="true" />
          </button>
        </div>}
        <nav aria-label={getCopy(design, "ariaMainNavigation")} className={`fm-menu-panel-links relative z-[1] flex flex-1 flex-col ${big.every ? "pt-9 pb-4" : "py-4"} [&_button]:font-[inherit] ${big.every ? "" : "[&_button]:opacity-80"}`}>
          {links(close, big)}
        </nav>
      </div>, document.body)}
  </div>;
}

/** A phone-menu category whose sub-categories fold away under a + beside it (Style › Header & announcement bar). */
function FoldItem({ design, label, main, subs, startOpen }: { design: any; label: string; main: ReactNode; subs: ReactNode[]; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const name = (key: string) => String(getCopy(design, key) ?? "").replace("{category}", label);
  return <div className="fm-menu-fold" data-open={open ? "true" : undefined}>
    <div className="fm-menu-fold-row flex items-center [&>a]:min-w-0 [&>a]:flex-1">
      {main}
      <button type="button" className="fm-menu-fold-btn mr-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:opacity-70"
        aria-expanded={open} aria-label={name(open ? "navMenuHideSubs" : "navMenuShowSubs")} onClick={() => setOpen(o => !o)}>
        {open ? <Minus size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
      </button>
    </div>
    {open && <div className="fm-menu-fold-subs">{subs}</div>}
  </div>;
}

/** Where a bar item goes: its page, its category's listing, or the Shop link's own address. */
const itemPath = (item: NavItem, slug: (s: string) => string) =>
  item.kind === "page" ? `/page/${item.page.slug}` : item.kind === "link" || item.kind === "own" ? item.to : `/collections/${slug(catName(item.category))}`;

/** The links under a bar item: its sub-categories, or an own link's sub-links (and theirs, one after another). */
const subLinks = (item: NavItem, slug: (s: string) => string): { key: string; to: string; label: string }[] => {
  if (item.kind === "page") return [];
  if (item.kind !== "own") return item.children.filter(c => c.showInNav !== false).map(c => ({ key: `cat:${c.id}`, to: `/collections/${slug(c.name)}`, label: navWord(c) }));
  const flat = (list: MenuItem[]): { key: string; to: string; label: string }[] => list.flatMap(c => [{ key: `menu:${c.id}`, to: resolveHref(c), label: c.label }, ...flat(c.children || [])]);
  return flat(item.children);
};

/** Style › Header layout › "Social media icons in the phone menu": the shop's accounts as a row at the menu's foot. */
function MenuSocial({ design, links }: { design: any; links: SocialLink[] }) {
  return <SocialIconRow design={design} links={links} className="fm-menu-social mt-2 flex flex-wrap items-center gap-1 border-t border-current/20 px-4 pt-3" />;
}

/** The shop's accounts as a row of icons: in the phone menu, and in the header on computers (`header`). */
export function SocialIconRow({ design, links, className, color, header = false }: { design: any; links: SocialLink[]; className: string; color?: string; header?: boolean }) {
  const label = (name: string) => String(getCopy(design, "footerSocialAria") ?? "").replace("{network}", name) || name;
  const icons = links.map((l) => <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer me" aria-label={label(l.name)} title={l.name} data-social={l.key}
    className={`inline-flex items-center justify-center opacity-75 transition-opacity hover:opacity-100 ${header ? "h-9 w-9" : "h-11 w-11"}`}>
    <svg width={header ? 15 : 18} height={header ? 15 : 18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d={l.path} /></svg>
  </a>);
  return header
    ? <div className={className} style={color ? { color } : undefined} data-studio-target="style:header" data-studio-label="Header social icons">{icons}</div>
    : <div className={className} data-studio-target="style:header" data-studio-label="Phone menu social icons">{icons}</div>;
}

/** "tabs" (a sideways-scrolling row of links) unless Studio picked the drop-down "menu" or the "icon" menu button
 *  that sits in the header row beside the shop's name (one row on phones: menu, name, search, bag). */
export const mobileNavStyle = (d: any): "tabs" | "menu" | "icon" => (d?.mobileNavStyle === "menu" ? "menu" : d?.mobileNavStyle === "icon" ? "icon" : "tabs");

/** True when phones get the menu button inside the header row (Style › Header layout › "Phone navigation style"). */
export const phoneMenuInHeader = (d: any): boolean => d?.showMobileNavigation !== false && mobileNavStyle(d) === "icon";

/** Style › Header layout › "Menu button as a word": "Menu" at the end of the phone header, after the bag. */
export const phoneMenuWord = (d: any): boolean => d?.phoneMenuWord === true && phoneMenuInHeader(d);

/** The phone-only menu button for the header row; computers keep their own links. */
export function PhoneHeaderMenu(props: { design: any; pages: any[]; onSearch: () => void; showThemeToggle?: boolean }) {
  return <div className="flex shrink-0 md:hidden"><MobileStorefrontNav {...props} everywhere /></div>;
}

type Tab = { key: string; to: string; label: string; children?: { key: string; to: string; label: string }[]; own?: boolean };

function MobileNavTabs({ design, d, groups, bookings, showThemeToggle, pathname, slug, social }: { design: any; d: any; groups: ReturnType<typeof headerNav>; bookings: boolean; showThemeToggle: boolean; pathname: string; slug: (s: string) => string; social: SocialLink[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  // A category with sub-categories opens a drop-down (All + each sub-category), like the desktop header.
  const tabs: Tab[] = [];
  for (const item of groups.primary) {
    if (item.kind === "page") { tabs.push({ key: item.key, to: `/page/${item.page.slug}`, label: item.label }); continue; }
    const children = subLinks(item, slug);
    tabs.push({ key: item.key, to: itemPath(item, slug), label: item.label, children: children.length ? children : undefined, own: item.kind === "own" });
  }
  const secondary: typeof tabs = [];
  if (d.showSecondaryNavigation !== false) for (const item of groups.secondary) if (item.kind === "page") secondary.push({ key: item.key, to: `/page/${item.page.slug}`, label: item.label });
  const events = useEventsLive();
  const classes = useClassesLive();
  const giving = useGivingLive();
  const extras: typeof tabs = [];
  if (headerButtonTo(d)) extras.push({ key: "header-button", to: headerButtonTo(d), label: getCopy(design, "headerButtonLabel") });
  if (bookingsLinkShown(bookings, d)) extras.push({ key: "bookings", to: "/book", label: getCopy(design, "bookTimeNavLink") });
  if (eventsLinkShown(events, d)) extras.push({ key: "events", to: "/events", label: getCopy(design, "eventsNavLink") });
  if (classesLinkShown(classes, d)) extras.push({ key: "classes", to: "/classes", label: getCopy(design, "classesNavLink") });
  if (supportLinkShown(giving, d)) extras.push({ key: "support", to: "/support", label: getCopy(design, "supportNavLink") });
  if (!d.hideHeaderWishlist) extras.push({ key: "wishlist", to: "/wishlist", label: getCopy(design, "ariaWishlist") });
  if (!d.hideHeaderAccount && accountsEnabled(design)) extras.push({ key: "account", to: "/account", label: getCopy(design, "ariaAccount") });
  const activeKey = [...tabs.flatMap(t => [t, ...(t.children || [])]), ...secondary, ...extras].find(t => pathname.endsWith(t.to))?.key;
  // Bring the current page's tab into view when it sits past the right edge.
  useEffect(() => {
    const row = rowRef.current;
    const el = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && el && (el.offsetLeft + el.offsetWidth > row.scrollLeft + row.clientWidth || el.offsetLeft < row.scrollLeft)) row.scrollLeft = Math.max(0, el.offsetLeft - 24);
  }, [activeKey]);
  const tab = (t: Tab) => {
    if (t.children) {
      const on = t.key === activeKey || t.children.some(c => c.key === activeKey);
      return <NavDropdown key={t.key} design={d} copyDesign={design} label={t.label}
        className={`min-h-11 shrink-0 border-b-2 font-semibold ${on ? "" : "border-transparent opacity-80"}`}
        linkStyle={on ? { color: navActiveColor(d), borderColor: "currentColor" } : { color: d.navLinkColor || (elementScheme(d, "header") ? "currentColor" : d.headerColor) || "var(--text)" }}
        hideAll={t.own || undefined} all={{ key: `${t.key}:all`, label: t.label, to: t.to, active: t.key === activeKey }}
        entries={t.children.map(c => ({ ...c, active: c.key === activeKey }))} />;
    }
    const on = t.key === activeKey;
    return <SmartLink newTab={t.own} key={t.key} to={t.to} onClick={t.key === "account" ? signInClick : undefined} aria-current={on ? "page" : undefined}
      className={`flex min-h-11 shrink-0 items-center border-b-2 font-semibold ${on ? "" : "border-transparent opacity-80 hover:opacity-100"}`}
      style={on ? { color: navActiveColor(d), borderColor: "currentColor" } : undefined}>{t.label}</SmartLink>;
  };
  const size = Number(d.mobileNavTabSize) > 0 ? Number(d.mobileNavTabSize) : 14;
  return <nav aria-label={getCopy(design, "ariaMainNavigation")} className="md:hidden border-t border-current/20" data-ga-menu="phone" data-studio-target="style:header|menus:categories|copy:Header" data-studio-label="Mobile navigation">
    {/* relative: the light and dark switch has an icon and a hidden label placed by position; only a positioned row keeps them from widening the whole page. */}
    <div ref={rowRef} className="fm-mobile-tabs relative flex items-stretch gap-6 overflow-x-auto whitespace-nowrap px-6" style={{ scrollbarWidth: "none", fontSize: size }}>
      {tabs.map(tab)}
      {secondary.length > 0 && <div role="group" aria-label={getCopy(design, "secondaryNavigationAria")} className="contents" data-studio-target="menus:header-order|style:header|copy:Header" data-studio-label="Publisher navigation">{secondary.map(tab)}</div>}
      {extras.map(tab)}
      {isBilingual(design) && <div className="flex shrink-0 items-center [&_select]:-my-3 [&_select]:py-3"><LanguageSwitcher design={design} /></div>}
      {/* The currency box is a ~19px line: its select gets a 43px tap area (padding cancelled by margin, so nothing moves). */}
      {!d.hideCurrencySelector && <div className="flex shrink-0 items-center [&_select]:-my-3 [&_select]:py-3"><CurrencySelector label={getCopy(design, "currencyLabel")} ariaLabel={getCopy(design, "ariaCurrency")} /></div>}
      {showThemeToggle && <div className="flex shrink-0 items-center"><ThemeToggle label={getCopy(design, "ariaThemeToggle")} /></div>}
      {social.length > 0 && <SocialIconRow design={design} links={social} className="fm-menu-social flex shrink-0 items-center" />}
    </div>
  </nav>;
}
