import {
  Fragment, createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import {
  AlertTriangle, BookOpen, Building2, Check, Pencil, ChevronDown, ChevronRight, CircleCheck, CircleDashed, Clock, CreditCard, FileText, FolderOpen,
  Gift, Globe, Hourglass, Inbox, Landmark, LayoutGrid, Lock, Minus, NotebookPen, Package, Percent, Receipt, Repeat, RotateCw, Search,
  ShoppingCart, Store, Tag, Truck, Users, Waves, X,
} from "lucide-react";
import { GoodsArt, goodsFor } from "./goodsArt";
import { createPortal } from "react-dom";
import "./adminThemes.css";
import "./riso.css";
import "./calm.css";
import "./popup.css";
import { NewMenu } from "../pickers/MenuRows";
import { useMenuRoom } from "../pickers/menuRoom";
import { useNewMenus } from "../pickers/newMenus";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { useTypedGuard } from "../../lib/typedGuard";
import { usePageScroll, type ScreenKey } from "./pageScroll";
import { CardMark } from "./cardMark";
import { confirmMark, dialogMark, type DialogMark } from "./dialogMark";
import { BrandLogo, type BrandId } from "../../components/brand/BrandLogo";
import { AmountInput, pickZero } from "./AmountInput";
export { useFocusTrap };

const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(" ");

/* ── Shell ───────────────────────────────────────────────────────────── */

export function AppShell({ appearance = "light", sidebar, topbar, children, mainId = "rp-main", overlay, screen = { page: "" } }: {
  appearance?: "light" | "dark";
  sidebar: ReactNode; topbar: ReactNode; children: ReactNode; mainId?: string;
  /** Fixed-position app-level UI (e.g. SyncChip) that must inherit the shell tokens. */ overlay?: ReactNode;
  /** Which screen is open, so each one opens at its top (riso/pageScroll.ts). */ screen?: ScreenKey;
}) {
  const scroll = usePageScroll(screen);
  return (
    <div className="rp" data-rp-appearance={appearance}>
      <a className="rp-skip-link" href={`#${mainId}`}>Skip to content</a>
      <div className="rp-app">
        {sidebar}
        <div className="rp-app-body">
          {topbar}
          <main id={mainId} tabIndex={-1} className="rp-workspace" ref={scroll.ref} onScroll={scroll.onScroll}>
            <div className="rp-workspace-inner">{children}</div>
          </main>
        </div>
      </div>
      {overlay}
    </div>
  );
}

export type NavEntry = {
  id: string; label: string; icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  children?: Array<{ id: string; label: string; icon?: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>; badge?: number; tag?: string }>;
  /** The colour behind the item's picture (riso/areas.ts). */
  tone?: EmptyTone;
  /** A short word beside the label, like "Beta". */
  tag?: string;
  /** A small group heading shown above this item (e.g. "Settings"). */
  section?: string;
  /** Count of things waiting on this page (e.g. orders to ship); hidden at 0. */
  badge?: number;
  /** The parent page a flattened child item belongs to (e.g. "settings"); phones lay these out as a grid of short links. */
  group?: string;
};

export function Sidebar({ brand, top, items, activeId, activeChildId, onSelect, onSelectChild, open, onClose, footer, flat }: {
  brand: ReactNode; top?: ReactNode; items: NavEntry[]; activeId: string | null; activeChildId?: string;
  /** Top-level items only (redesign): an item's pages show as PageTabs above the content, not listed under it. */
  flat?: boolean;
  onSelect: (id: string) => void; onSelectChild: (parentId: string, childId: string) => void;
  open: boolean; onClose: () => void; footer: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useFocusTrap(ref, open && typeof window !== "undefined" && window.matchMedia?.("(max-width: 1023px)").matches, onClose);
  return (
    <>
      {open && <div className="rp-scrim" onClick={onClose} aria-hidden="true" />}
      <aside ref={ref} className="rp-sidebar" data-open={open} aria-label="Admin sidebar">
        <div className="rp-sidebar-brand">
          {brand}
          {/* The rail is a drawer on phones and tablets; it closes from here as well as from the scrim and Escape. */}
          <button type="button" className="rp-icon-btn rp-drawer-close" aria-label="Close menu" onClick={onClose}><X size={20} aria-hidden /></button>
        </div>
        {top}
        <nav className="rp-nav" aria-label="Primary">
          <ul className="rp-nav-list">
            {items.map((item) => {
              const active = activeId === item.id;
              const Icon = item.icon;
              return (
                <Fragment key={item.id}>
                {item.section && <li className="rp-nav-section-row" aria-hidden="true"><div className="rp-nav-section">{item.section}</div></li>}
                <li data-group={item.group}>
                  <button
                    type="button" className="rp-nav-item" data-nav={item.id} data-tone={item.tone}
                    aria-current={active ? "page" : undefined}
                    aria-expanded={item.children && !flat ? active : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <Icon size={18} aria-hidden />
                    <span className="rp-nav-label">{item.label}</span>
                    {item.tag && <span className="rp-nav-tag">{item.tag}</span>}
                    {!!item.badge && (
                      <span className="rp-nav-badge" aria-label={`${item.badge} need attention`}>{item.badge > 99 ? "99+" : item.badge}</span>
                    )}
                    {item.children && !flat && <ChevronRight size={14} className="rp-nav-chevron" aria-hidden />}
                  </button>
                  {item.children && active && !flat && (
                    <ul className="rp-nav-sublist" aria-label={`${item.label} sections`}>
                      {item.children.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button" className="rp-nav-subitem"
                            aria-current={activeChildId === c.id ? "page" : undefined}
                            onClick={() => onSelectChild(item.id, c.id)}
                          >{c.label}{c.tag && <span className="rp-nav-tag">{c.tag}</span>}{!!c.badge && (
                            <span className="rp-nav-badge" aria-label={`${c.badge} need attention`}>{c.badge > 99 ? "99+" : c.badge}</span>
                          )}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
                </Fragment>
              );
            })}
          </ul>
        </nav>
        <div className="rp-sidebar-foot">{footer}</div>
      </aside>
    </>
  );
}

/**
 * The pages inside one menu item, as a row of pills above the page (redesign, 11 November 2026). They move between
 * pages, so they are links in a nav marked with aria-current, not tabs. Settings passes `groups` for its headings.
 */
/** A page's own sections, listed under it in the settings column on a laptop (the page shows its own tabs on a phone). */
export type PageSubLinks = { links: Array<{ id: string; label: string }>; current: string; onPick: (id: string) => void };

export function PageTabs({ label, groups, current, onPick, column, searchable }: {
  label: string; current: string; onPick: (id: string) => void;
  /** A column of links under their headings, beside the page (Settings), instead of a row of pills. */ column?: boolean;
  groups: Array<{ label?: string; pages: Array<{ id: string; label: string; badge?: number; sub?: PageSubLinks;
    /** Drawn before the name (riso/areas.ts). */ icon?: React.ComponentType<any>; tone?: string }> }>;
  searchable?: { placeholder: string; match: (page: { id: string; label: string }, query: string) => boolean };
}) {
  const [query, setQuery] = useState("");
  const shownGroups = column && searchable && query.trim()
    ? groups
        .map((g) => ({ ...g, pages: g.pages.filter((p) => searchable.match(p, query)) }))
        .filter((g) => g.pages.length > 0)
    : groups;
  // A row that slides sideways (phones) or a column taller than the screen (a laptop's Settings): bring the open page
  // into view. Only the menu scrolls, never the page.
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current;
    const pill = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !pill) return;
    const box = nav.getBoundingClientRect(), at = pill.getBoundingClientRect();
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
    if (nav.scrollHeight > nav.clientHeight) nav.scrollTop += at.top - box.top - (box.height - at.height) / 2;
  }, [current]);
  return (
    <nav ref={row} className="rp-page-tabs" data-layout={column ? "column" : undefined} aria-label={label}>
      {column && searchable && (
        <div className="rp-page-tabs-search" style={{ marginBottom: 8 }}>
          <SearchField
            label={searchable.placeholder}
            placeholder={searchable.placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {shownGroups.length === 0 ? (
        <div className="rp-hint" style={{ padding: "8px 4px", display: "grid", gap: 6 }}>
          <span>No settings match “{query.trim()}”.</span>
          <button type="button" className="rp-link" style={{ justifySelf: "start" }} onClick={() => setQuery("")}>Clear search</button>
        </div>
      ) : (
        shownGroups.map((g, i) => (
          <div className="rp-page-tabs-group" key={g.label ?? i} role={g.label ? "group" : undefined} aria-label={g.label}>
            {g.label && <span className="rp-page-tabs-heading" aria-hidden="true">{g.label}</span>}
            {g.pages.map((p) => (
              <a key={p.id} href={`#${p.id}`} className="rp-page-tab" data-tone={column ? p.tone : undefined} aria-current={current === p.id ? "page" : undefined}
                onClick={(e) => { e.preventDefault(); onPick(p.id); }}>
                {p.icon ? <span className="rp-page-tab-name"><span className="rp-page-tab-icon" aria-hidden="true"><p.icon size={17} strokeWidth={1.75} /></span>{p.label}</span> : p.label}
                {!!p.badge && <span className="rp-nav-badge" aria-label={`${p.badge} need attention`}>{p.badge > 99 ? "99+" : p.badge}</span>}
              </a>
            )).flatMap((link, k) => {
              const sub = g.pages[k].sub;
              // The open page's own sections, indented under it in the column (Shipping's five, calmer admin plan).
              return sub && column && current === g.pages[k].id ? [link, (
                <div key={`${g.pages[k].id}-sub`} className="rp-page-subtabs" role="group" aria-label={`${g.pages[k].label} sections`}>
                  {sub.links.map((l) => (
                    <a key={l.id} href={`#${g.pages[k].id}/${l.id}`} className="rp-page-subtab" aria-current={sub.current === l.id ? "true" : undefined}
                      onClick={(e) => { e.preventDefault(); sub.onPick(l.id); }}>{l.label}</a>
                  ))}
                </div>
              )] : [link];
            })}
          </div>
        ))
      )}
    </nav>
  );
}

export function Topbar({ children }: { children: ReactNode }) {
  return <header className="rp-topbar">{children}</header>;
}

export function Breadcrumbs({ trail }: { trail: Array<{ label: string; onClick?: () => void }> }) {
  return (
    <nav className="rp-breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={`${c.label}-${i}`} style={{ display: "contents" }}>
              {last || !c.onClick
                ? <span aria-current={last ? "page" : undefined}>{c.label}</span>
                : <button type="button" onClick={c.onClick}>{c.label}</button>}
              {!last && <ChevronRight size={12} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, description, breadcrumbs, actions, onHelp, badge, icon: Mark, logo, tone = "sky" }: {
  title: string; description?: string; breadcrumbs?: ReactNode; actions?: ReactNode;
  /** One status word beside the title (an order's "Paid"), so it reads with the number it belongs to. */
  badge?: TitleBadge;
  /** Simpler admin, change 9: a small "?" by the title opens Help with this page's answers first. */
  onHelp?: () => void;
  /** The page's picture on its part of the admin's colour, beside the title (riso/areas.ts). */
  icon?: React.ComponentType<any>; tone?: EmptyTone;
  /** A page about one company shows its logo in the picture's place. */
  logo?: BrandId;
}) {
  return (
    <div className="rp-page-header" data-mark={Mark || logo ? "" : undefined}>
      {logo ? <span className="rp-page-pic rp-page-logo" aria-hidden="true"><BrandLogo id={logo} size="lg" /></span>
        : Mark && <span className="rp-page-pic" data-tone={tone} aria-hidden="true"><Mark size={30} strokeWidth={1.75} /></span>}
      <div className="rp-page-words">
        {breadcrumbs}
        <div className="rp-page-titlerow">
          <h1 className="rp-page-title">{title}</h1>
          {badge && (badge.kind === "beta"
            ? <span className="rp-beta-tag" title="New, and still being finished. Tell us what you think from Help.">{badge.label}</span>
            : <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>)}
          {onHelp && <button type="button" className="rp-page-help" onClick={onHelp} aria-label={`Help with ${title}`} title="Help with this page">?</button>}
        </div>
        {description && <p className="rp-page-desc">{description}</p>}
      </div>
      {actions && <div className="rp-page-actions">{actions}</div>}
    </div>
  );
}

/**
 * The page's main buttons in its header, top right of the title, as the big shop builders place them (design pass,
 * 3 Nov 2026). The shell puts an empty spot in its PageHeader and hands it down through this slot; a page renders
 * `<PageActions>` anywhere and its buttons appear there. With no header (the Overview, a fixture) they stay in place.
 */
export const PageActionsSlot = createContext<HTMLElement | null>(null);

/**
 * A sub-page's own header (v4 form pages: New discount, Add an expense): a "← Back" link above its title and line.
 * The shell swaps its PageHeader for this while the sub-page is open; with no shell (a fixture) it draws one itself.
 */
export type TitleBadge = { label: string; tone: BadgeTone; kind?: "beta" };
/** A page sets the small tag beside the shell's title (a Beta page) with `<PageBadge>`, keeping its path line. */
export const PageBadgeSlot = createContext<((badge: TitleBadge | null) => void) | null>(null);
export function PageBadge({ beta }: { beta: true }) {
  const set = useContext(PageBadgeSlot);
  useEffect(() => {
    if (!set || !beta) return;
    set({ label: "Beta", tone: "info", kind: "beta" });
    return () => set(null);
  }, [set, beta]);
  return null;
}
export type PageHeadOverride = { title: string; description?: string; back?: { label: string; onClick: () => void }; badge?: TitleBadge; logo?: BrandId };
export const PageHeadSlot = createContext<((head: PageHeadOverride | null) => void) | null>(null);

export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="rp-back-link" onClick={onClick}>← {label}</button>;
}

export function PageHead({ title, description, back, badge, logo }: PageHeadOverride) {
  const set = useContext(PageHeadSlot);
  // The latest Back handler, so the shell's copy never calls a stale one (and re-renders don't loop through the shell).
  const onBack = useRef(back?.onClick);
  onBack.current = back?.onClick;
  const backLabel = back?.label;
  const badgeLabel = badge?.label;
  const badgeTone = badge?.tone;
  useEffect(() => {
    if (!set) return;
    set({ title, description, back: backLabel ? { label: backLabel, onClick: () => onBack.current?.() } : undefined, badge: badgeLabel && badgeTone ? { label: badgeLabel, tone: badgeTone } : undefined, logo });
    return () => set(null);
  }, [set, title, description, backLabel, badgeLabel, badgeTone, logo]);
  if (set) return null;
  return <PageHeader title={title} description={description} badge={badge} logo={logo} breadcrumbs={back ? <BackLink label={back.label} onClick={back.onClick} /> : undefined} />;
}
export function PageActions({ children }: { children: ReactNode }) {
  const target = useContext(PageActionsSlot);
  return target ? createPortal(children, target) : <div className="rp-page-actions rp-page-actions-inline">{children}</div>;
}

/* ── Cards ───────────────────────────────────────────────────────────── */

const FOLD_KEY = "lm:card-folded:";
function readFolded(key: string): boolean {
  try { return localStorage.getItem(FOLD_KEY + key) === "1"; } catch { return false; }
}
function writeFolded(key: string, folded: boolean) {
  try { folded ? localStorage.setItem(FOLD_KEY + key, "1") : localStorage.removeItem(FOLD_KEY + key); } catch { /* storage blocked */ }
}

/**
 * Inside an Overview board widget the widget's own bar carries the title and the fold button, so cards there
 * keep only their description and actions.
 */
export const CardInWidget = createContext(false);

/**
 * A page that draws its own masthead (the Overview) shows the admin alerts under it, as every other page does
 * under its PageHeader: the shell hands the alerts down through this slot instead of drawing them above the page.
 */
export const PageAlertsSlot = createContext<ReactNode>(null);

/**
 * A titled card. Cards with a title can be folded down to just their heading (chevron button); the choice is
 * remembered per browser by `foldKey` (default: the title). Pass `collapsible={false}` to keep a card always open.
 */
/**
 * Inside a v4 form kit page (`<CardsAsSections>`), every SectionCard draws as a kit section: its title, line and buttons
 * on the left, its body in one card on the right. Long pages built from cards (the product editor) take the kit's look
 * without each card being rewritten.
 */
export const CardsAsSections = createContext(false);

export function SectionCard({ title, description, actions, children, bodyClassName, flush, collapsible, foldKey, logo, ...rest }: {
  title?: string; description?: string; actions?: ReactNode; children: ReactNode; bodyClassName?: string; flush?: boolean;
  collapsible?: boolean; foldKey?: string;
  /** The partner company this card is about (Google Analytics, Stripe, QuickBooks …): its logo sits before the title. */
  logo?: BrandId;
  "data-print"?: "hide";
  /** A part the product editor leaves out of a new product until "More details" (simpler admin, change 8). */
  "data-extra"?: boolean;
}) {
  const inWidget = useContext(CardInWidget);
  const asSection = useContext(CardsAsSections);
  const canFold = !asSection && !inWidget && collapsible !== false && !!title;
  const key = foldKey || title || "";
  const [folded, setFolded] = useState(() => canFold && readFolded(key));
  const bodyId = useId();
  const toggle = () => setFolded(f => { writeFolded(key, !f); return !f; });
  const isFolded = canFold && folded;
  if (asSection) {
    return (
      <section className="rp-fk-section" {...rest}>
        <div className="rp-fk-section-head">
          {logo ? <BrandLogo id={logo} size="md" /> : <CardMark title={title} />}
          {title && <h2 className="rp-fk-section-title">{title}</h2>}
          {description && <p className="rp-fk-section-desc">{description}</p>}
          {actions && <div className="rp-fk-section-actions">{actions}</div>}
        </div>
        <div className={cx("rp-fk-card", bodyClassName)}>{children}</div>
      </section>
    );
  }
  const heading = (
    <>
      {title && !inWidget && <h2 className="rp-card-title" onClick={canFold ? toggle : undefined} style={canFold ? { cursor: "pointer" } : undefined}>{title}</h2>}
      {description && <p className="rp-card-desc">{description}</p>}
    </>
  );
  return (
    <section className="rp-card" data-folded={isFolded || undefined} {...rest}>
      {((title && (!inWidget || description)) || actions) && (
        <div className="rp-card-head" style={isFolded ? { borderBottom: 0 } : undefined}>
          {logo ? (
            <div className="rp-card-heading brand-card-heading" data-logo={logo}>
              <BrandLogo id={logo} size="md" />
              <div className="brand-card-heading-text">{heading}</div>
            </div>
          ) : <div className="rp-card-heading">{!inWidget && <CardMark title={title} />}<div className="rp-card-heading-words">{heading}</div></div>}
          {!isFolded && actions}
          {canFold && (
            <button type="button" className="rp-card-fold" aria-expanded={!isFolded} aria-controls={bodyId}
              aria-label={`${isFolded ? "Expand" : "Collapse"} ${title}`} title={isFolded ? "Expand" : "Collapse"} onClick={toggle}>
              <ChevronDown size={18} aria-hidden style={{ transform: isFolded ? "rotate(-90deg)" : "none", transition: "transform .15s" }} />
            </button>
          )}
        </div>
      )}
      <div id={bodyId} hidden={isFolded} className={flush ? bodyClassName : cx("rp-card-body", bodyClassName)}>{children}</div>
    </section>
  );
}

export function MetricCard({ label, value, footer, tone }: { label: string; value: ReactNode; footer?: ReactNode; tone?: "gold" | "warn" | "danger" }) {
  return (
    <div className="rp-card rp-metric">
      <div className="rp-metric-label">{label}</div>
      <div className="rp-metric-value" data-tone={tone}>{value}</div>
      {footer && <div className="rp-metric-foot">{footer}</div>}
    </div>
  );
}

/* ── Buttons ─────────────────────────────────────────────────────────── */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: "sm" | "md" | "lg"; icon?: ReactNode;
  /** Work in progress: the button is disabled, says so to screen readers and shows a small spinner in place of its icon. */
  busy?: boolean;
};
function makeButton(variant: string) {
  return function RisoButton({ size = "md", icon, className, children, type = "button", busy, disabled, ...rest }: BtnProps) {
    return (
      <button type={type} className={cx("rp-btn", `rp-btn-${variant}`, size === "sm" && "rp-btn-sm", size === "lg" && "rp-btn-lg", className)}
        disabled={disabled || busy || undefined} aria-busy={busy || rest["aria-busy"] || undefined} {...rest}>
        {busy ? <span className="rp-btn-spinner" aria-hidden="true" /> : icon}{children}
      </button>
    );
  };
}
export const PrimaryButton = makeButton("primary");
export const SecondaryButton = makeButton("secondary");
export const GhostButton = makeButton("ghost");
export const InkButton = makeButton("ink");
export const OutlineButton = makeButton("gold-outline");
export const DestructiveButton = makeButton("danger");
export const ConfirmButton = makeButton("success");

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "danger" | "success" }>(
  function IconButton({ label, tone, className, children, type = "button", ...rest }, ref) {
    return (
      <button ref={ref} type={type} aria-label={label} title={label} data-tone={tone} className={cx("rp-icon-btn", className)} {...rest}>
        {children}
      </button>
    );
  });

/* ── Fields ──────────────────────────────────────────────────────────── */

type FieldWrap = { label: string; hint?: string; error?: string; hideLabel?: boolean };

function Field({ id, label, hint, error, hideLabel, children }: FieldWrap & { id: string; children: ReactNode }) {
  return (
    <div className="rp-field">
      <label htmlFor={id} className={hideLabel ? "rp-sr-only" : "rp-label"}>{label}</label>
      {children}
      {hint && !error && <span id={`${id}-hint`} className="rp-hint">{hint}</span>}
      {error && <span id={`${id}-err`} role="alert" className="rp-error-text">{error}</span>}
    </div>
  );
}
const describe = (id: string, hint?: string, error?: string) =>
  error ? `${id}-err` : hint ? `${id}-hint` : undefined;

/** A box with decimals (`inputMode="decimal"`, or a number box whose step isn't whole) reads "12,50" too; see AmountInput. */
export function TextField({ label, hint, error, hideLabel, className, asTyped, rate, ...rest }: FieldWrap & InputHTMLAttributes<HTMLInputElement> & {
  /** Hands over exactly what was typed, for a refund that must ask what "1,234" means. */ asTyped?: boolean;
  /** An exchange rate, where a comma is always the decimal one. */ rate?: boolean }) {
  const own = useId(), id = rest.id ?? own; // the label follows a caller's own id
  const decimals = !asTyped && (rest.inputMode === "decimal" || (rest.type === "number" && rest.step !== undefined && !Number.isInteger(Number(rest.step))));
  const box = { id, className: cx("rp-input", className), "aria-invalid": !!error || undefined, "aria-describedby": describe(id, hint, error), ...rest };
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      {decimals ? <AmountInput {...box} rate={rate} /> : <input {...box} onClick={(e) => { if (rest.type === "number") pickZero(e.currentTarget); rest.onClick?.(e); }} />}
    </Field>
  );
}

export function TextArea({ label, hint, error, hideLabel, className, ...rest }: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const own = useId(), id = rest.id ?? own; // the label follows a caller's own id
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <textarea id={id} className={cx("rp-textarea", className)} aria-invalid={!!error || undefined}
        aria-describedby={describe(id, hint, error)} {...rest} />
    </Field>
  );
}

export function SelectField({ label, hint, error, hideLabel, className, children, ...rest }: FieldWrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const own = useId(), id = rest.id ?? own; // the label follows a caller's own id
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <select id={id} className={cx("rp-select", className)} aria-invalid={!!error || undefined}
        aria-describedby={describe(id, hint, error)} {...rest}>{children}</select>
    </Field>
  );
}

export function SearchField({ label, className, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={cx("rp-search", className)}>
      <label htmlFor={id} className="rp-sr-only">{label}</label>
      <Search size={16} className="rp-search-icon" aria-hidden />
      <input id={id} type="search" className="rp-input" {...rest} />
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="rp-toggle">
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
        className="rp-toggle-track" onClick={() => onChange(!checked)} />
      <span aria-hidden="true">{label}</span>
    </label>
  );
}

export function Checkbox({ label, ...rest }: { label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label className="rp-check"><input type="checkbox" {...rest} />{label}</label>
  );
}

export type BadgeTone = "neutral" | "primary" | "info" | "success" | "warning" | "danger";
// Status never relies on colour alone: every badge carries a glyph AND a word.
const BADGE_GLYPH: Record<BadgeTone, string> = { neutral: "○", primary: "●", info: "●", success: "✓", warning: "⚠", danger: "✕" };
/**
 * A status pill: glyph + word. `glyph` replaces the tone's glyph with your own (e.g. "▲"), or `false` drops it when the
 * words already carry their own mark (so nothing shows two glyphs). Default unchanged: the tone's glyph.
 */
export function StatusBadge({ tone = "neutral", glyph, children }: { tone?: BadgeTone; glyph?: string | false; children: ReactNode }) {
  const mark = glyph === false ? null : glyph ?? BADGE_GLYPH[tone];
  return <span className="rp-badge" data-tone={tone}>{mark ? <span aria-hidden="true">{mark}</span> : null}{children}</span>;
}

/* ── Data ────────────────────────────────────────────────────────────── */

export type Column<T> = {
  key: string; header: string; numeric?: boolean; lead?: boolean; render: (row: T) => ReactNode;
  /** Where the cell goes in the two-line row a phone shows. Left out, `phonePlaces` picks: the lead cell and the last
   *  figure on line one, the rest small on line two (a figure with its column name), a button or badge at the right.
   *  "end" = right of line one (a bare count keeps its name); "sub" = line two without its name; "label" = line two with its name; "act" = right of line two; "hide". */
  phone?: PhonePlace;
};
export type PhonePlace = "lead" | "end" | "sub" | "label" | "act" | "hide";
/** Where every column goes in a phone's two-line row. */
export function phonePlaces(columns: Array<Pick<Column<never>, "key" | "header" | "numeric" | "lead" | "phone">>): PhonePlace[] {
  const lead = Math.max(0, columns.findIndex((c) => c.phone === "lead" || (c.lead && !c.phone)));
  const end = columns.some((c) => c.phone === "end") ? -1 : columns.reduce((last, c, i) => (c.numeric && i !== lead && !c.phone ? i : last), -1);
  return columns.map((c, i) => c.phone ?? (i === lead ? "lead" : i === end ? "end"
    : !c.header || /^(status|state|action|actions)$/i.test(c.header) ? "act" : c.numeric ? "label" : "sub"));
}
/** A cell with nothing to say ("-", "—") takes no room in a phone row. */
const plainCount = (v: ReactNode) => typeof v === "number" || (typeof v === "string" && /^\d[\d,. ]*$/.test(v));
const blankCell = (v: ReactNode) => v === null || v === undefined || v === false || v === "" || v === "-" || v === "—";
export type RowState = "pending" | "failed" | "conflict";

export function DataTable<T>({ columns, rows, rowKey, caption, empty, rowState, sticky, onRowClick, rowProps, stackOnPhone = true }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; caption: string; empty?: ReactNode;
  rowState?: (r: T) => RowState | undefined; sticky?: boolean;
  /** On phones (≤767px) each row becomes a short two-line row (24 December 2026; `Column.phone` says where a cell goes).
   *  "fields" = one card a row, every cell under its column name: for tables you type in. false = a table that scrolls
   *  sideways inside its own box. */
  stackOnPhone?: boolean | "fields";
  /** Pointer shortcut: clicking anywhere on a row (outside its own links/buttons). Keep a keyboard
   *  control for the same action inside the row, e.g. a button in the lead cell. */
  onRowClick?: (r: T) => void;
  /** Extra attributes for a row's <tr> (e.g. drag-and-drop handlers). */
  rowProps?: (r: T) => React.HTMLAttributes<HTMLTableRowElement> | undefined;
}) {
  if (!rows.length && empty) return <>{empty}</>;
  const short = stackOnPhone === true;
  const places = short ? phonePlaces(columns) : [];
  return (
    <div className="rp-table-wrap" data-sticky={sticky || undefined} data-stack={short ? "list" : stackOnPhone ? "phone" : undefined} tabIndex={0} role="region" aria-label={caption}>
      <table className="rp-table">
        <caption className="rp-sr-only">{caption}</caption>
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col" className={c.numeric ? "rp-num" : undefined}>{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} {...rowProps?.(r)} data-row-state={rowState?.(r)} style={onRowClick ? { cursor: "pointer" } : rowProps?.(r)?.style}
              tabIndex={onRowClick ? 0 : undefined}
              data-clickable={onRowClick ? "true" : undefined}
              onKeyDown={onRowClick ? (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onRowClick(r); } } : undefined}
              onClick={onRowClick ? (e) => { if (!(e.target as HTMLElement).closest?.("a,button,input,select,textarea,label")) onRowClick(r); } : undefined}>{(() => {
                const cells = columns.map((c) => c.render(r));
                const small = (i: number) => (places[i] === "sub" || places[i] === "label") && !blankCell(cells[i]);
                const lastSmall = short ? columns.reduce((last, _c, i) => (small(i) ? i : last), -1) : -1;
                return columns.map((c, i) => <td key={c.key} data-label={c.header || undefined}
                  data-phone={short ? (blankCell(cells[i]) ? "hide" : places[i]) : undefined} data-more={small(i) && i !== lastSmall ? "" : undefined}
                  data-named={short && places[i] !== "lead" && (places[i] === "label" || plainCount(cells[i])) ? "" : undefined}
                  className={cx(c.numeric && "rp-num", c.lead && "rp-lead")}>{cells[i]}</td>);
              })()}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="rp-filter-bar" role="search">{children}</div>;
}

export function Pagination({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (p: number) => void }) {
  return (
    <nav className="rp-pagination" aria-label="Pagination">
      <span aria-live="polite">Page {page} of {Math.max(pageCount, 1)}</span>
      <span style={{ display: "flex", gap: 8 }}>
        <SecondaryButton size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</SecondaryButton>
        <SecondaryButton size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</SecondaryButton>
      </span>
    </nav>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label, idPrefix = "", variant }: {
  /** `unsaved` marks a sub tab holding edits that aren't saved yet (a dot, read out as "unsaved changes"). */
  tabs: Array<{ id: T; label: string; count?: number; unsaved?: boolean }>; value: T; onChange: (id: NoInfer<T>) => void; label: string;
  /** Keeps button ids unique when two tab rows on one page share a tab id (the Overview's "all"). */
  idPrefix?: string;
  /** "page" draws a plain underlined row for a page's own sections; filter rows keep the boxed look. */
  variant?: "page";
}) {
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.id);
    requestAnimationFrame(() => document.getElementById(`rp-tab-${idPrefix}${next.id}`)?.focus());
  };
  return (
    <div className="rp-tabs" data-variant={variant} role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button key={t.id} id={`rp-tab-${idPrefix}${t.id}`} type="button" role="tab" className="rp-tab"
          aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}>
          {t.label}{t.count !== undefined && <span className="rp-tab-count">{t.count}</span>}
          {t.unsaved && <><span aria-hidden="true" style={{ color: "var(--rp-warning)" }}>●</span><span className="rp-sr-only">(unsaved changes)</span></>}
        </button>
      ))}
    </div>
  );
}

/**
 * The content of one sub tab, labelled by its `Tabs` button (`tabId` = that tab's id). Hidden tabs stay mounted, so
 * edits typed on one sub tab survive switching to another.
 */
export function TabPanel({ tabId, active, children, alone = false }: {
  tabId: string; active: boolean; children: ReactNode;
  /** The page shows this panel without its tabs (only one applies), so it isn't announced as a tab's panel. */ alone?: boolean;
}) {
  if (alone) return <div id={`rp-panel-${tabId}`} hidden={!active}>{children}</div>;
  return <div role="tabpanel" id={`rp-panel-${tabId}`} aria-labelledby={`rp-tab-${tabId}`} hidden={!active}>{children}</div>;
}

/* ── Overlays ────────────────────────────────────────────────────────── */

export function Dialog({ open, onClose, title, description, footer, footerStart, logo, mark, children, size, variant = "dialog", appearance, unsaved, savesItself }: {
  open: boolean; onClose: () => void; title: string; description?: string; footer?: ReactNode;
  /** Partner companies this dialog is about: their logos sit before the title. */ logo?: BrandId | BrandId[];
  /** The round picture above the title. Left out, it comes from the job in the title (dialogMark); null = none. */ mark?: DialogMark | null | { node: ReactNode };
  /** A destructive action, alone on the far left of the footer. */ footerStart?: ReactNode;
  children: ReactNode; size?: "sm" | "md" | "lg" | "wide" | "full"; variant?: "dialog" | "drawer"; appearance?: "light" | "dark";
  /** Something was chosen here that isn't saved. Typed words are noticed without it. */ unsaved?: boolean;
  /** Saves as you go, so there is never anything to lose by closing it. */ savesItself?: boolean;
}) {
  // `appearance` set = mounted outside an AppShell (owns its tokens); unset = inherits the shell's.
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // A click outside or Escape never loses what was typed: it asks first. The X and Cancel are plain answers already.
  const typed = useTypedGuard(ref, open);
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (!open) setAsking(false); }, [open]);
  const slip = () => { if (!savesItself && (unsaved || typed())) setAsking(true); else onClose(); };
  useFocusTrap(ref, open, asking ? () => setAsking(false) : slip);
  if (!open) return null;
  const shown = mark !== undefined ? mark : logo ? null : dialogMark(title);
  return (
    <div className={appearance ? "rp rp-dialog-root" : "rp-dialog-root"} data-variant={variant} data-rp-appearance={appearance} style={appearance ? { background: "transparent" } : undefined}>
      <div className="rp-dialog-scrim" onClick={slip} aria-hidden="true" />
      <div ref={ref} className="rp-dialog" data-size={size} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        style={size === "full" ? { width: "min(100%, 1400px)", height: "calc(100dvh - 32px)", maxHeight: "none" } : undefined}>
        <div className="rp-dialog-head" data-tone={shown && "tone" in shown ? shown.tone : shown ? "lilac" : logo ? undefined : "sky"}>
          <div className="rp-dialog-headline" data-mark={!shown ? undefined : size === "sm" && variant === "dialog" ? "above" : "beside"}>
            {shown && ("node" in shown ? <span className="rp-dialog-face" aria-hidden="true">{shown.node}</span>
              : <span className="rp-dialog-mark" data-tone={shown.tone} aria-hidden="true">{shown.icon}</span>)}
            <div>
            <h2 id={titleId} className="rp-dialog-title">{logo && (
              <span className="rp-dialog-logos">{(Array.isArray(logo) ? logo : [logo]).map((id) => <BrandLogo key={id} id={id} size="md" />)}</span>
            )}{title}</h2>
            {description && <p className="rp-card-desc">{description}</p>}
            </div>
          </div>
          <IconButton label="Close dialog" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
        <div className="rp-dialog-body">{children}</div>
        {(footer || footerStart) && <div className="rp-dialog-foot">{footerStart && <span className="rp-foot-start">{footerStart}</span>}{footer}</div>}
        {asking && (
          <div className="rp-dialog-keep" role="group" aria-label="Close without saving?">
            <span role="status">You haven't saved this yet.</span>
            <SecondaryButton onClick={() => { setAsking(false); onClose(); }}>Throw it away</SecondaryButton>
            <InkButton autoFocus onClick={() => setAsking(false)}>Keep going</InkButton>
          </div>
        )}
      </div>
    </div>
  );
}

export const Drawer = (p: Omit<Parameters<typeof Dialog>[0], "variant">) => <Dialog {...p} variant="drawer" />;

/** Red only when the button loses something ("Delete", "Remove"...); a safe yes ("Mark paid", "Send it") stays black. */
export function confirmTone(label?: string): "danger" | "plain" {
  if (!label) return "danger";
  return /^(delete|remove|disconnect|unlink|discard|leave|cancel|end\b|stop|turn (it )?off|disable|refund|reset|replace|rewrite|close|take it back|undo|clock out|ask them not|mark as not made|switch back|show the wall|make new|get a new|issue new)/i.test(label.trim()) ? "danger" : "plain";
}

/** Compact confirm dialog for destructive actions. */
export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onCancel, appearance, tone = "danger" }: {
  open: boolean; title: string; message: string; confirmLabel?: string;
  onConfirm: () => void; onCancel: () => void; appearance?: "light" | "dark";
  /** "plain" for a safe yes (nothing is lost), so the button isn't red. */
  tone?: "danger" | "plain";
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} appearance={appearance} size="sm" mark={confirmMark(confirmLabel, tone)}
      footer={<>
        <SecondaryButton data-autofocus onClick={onCancel}>Cancel</SecondaryButton>
        {tone === "plain"
          ? <PrimaryButton onClick={onConfirm}>{confirmLabel}</PrimaryButton>
          : <DestructiveButton onClick={onConfirm}>{confirmLabel}</DestructiveButton>}
      </>}>
      <p className="rp-card-desc" style={{ margin: 0, fontSize: "var(--rp-text-base)" }}>{message}</p>
    </Dialog>
  );
}

/* ── Toast (uses a polite live region; auto-dismiss, optional Undo) ──── */

type ToastOpts = { actionLabel?: string; onAction?: () => void; tone?: "ok" | "warn" | "err" };
type ToastItem = { id: number; message: string } & ToastOpts;
const ToastCtx = createContext<(m: string, o?: ToastOpts) => void>(() => {});
export const useRisoToast = () => useContext(ToastCtx);

/** Milliseconds a message stays: longer with an Undo button, longest for problems (they are the ones people need to read). */
export const toastLifetime = (o?: ToastOpts) => (o?.tone === "err" || o?.tone === "warn" ? 10000 : o?.onAction ? 8000 : 4000);
const MAX_TOASTS = 4;

function ToastCard({ t, onClose }: { t: ToastItem; onClose: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(onClose, toastLifetime(t));
  }, [onClose, t]);
  const stop = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => { start(); return stop; }, [start, stop]);
  return (
    <div className="rp-toast" data-tone={t.tone} onMouseEnter={stop} onMouseLeave={start} onFocus={stop} onBlur={start}>
      <span className="rp-toast-text">{t.message}</span>
      {t.onAction && (
        <SecondaryButton size="sm" style={{ color: "inherit", borderColor: "currentColor" }}
          onClick={() => { t.onAction?.(); onClose(); }}>
          {t.actionLabel || "Undo"}
        </SecondaryButton>
      )}
      <button type="button" className="rp-toast-x" aria-label="Dismiss message" onClick={onClose}><X size={16} aria-hidden /></button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, o?: ToastOpts) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, message, ...o }].slice(-MAX_TOASTS));
  }, []);
  const close = useCallback((id: number) => setItems((s) => s.filter((t) => t.id !== id)), []);
  const problems = items.filter((t) => t.tone === "err");
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="rp rp-toast-stack">
        <div className="rp-toasts" aria-live="polite" role="status">
          {items.filter((t) => t.tone !== "err").map((t) => <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />)}
        </div>
        {/* Problems are announced at once, in their own region */}
        <div className="rp-toasts" aria-live="assertive" role="alert">
          {problems.map((t) => <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />)}
        </div>
      </div>
    </ToastCtx.Provider>
  );
}

/* ── States ──────────────────────────────────────────────────────────── */

/** `inline`: the small version for inside a card or widget — no icon, about 80px tall, left-aligned. */
/** One line-icon set for every empty/error state: pages may pass a short glyph or emoji, which maps onto the matching icon. */
const STATE_ICONS: Record<string, typeof Inbox> = {
  "📭": Inbox, "⚠": AlertTriangle, "%": Percent, "🌍": Globe, "🎁": Gift, "🏷️": Tag, "🏷": Tag, "💳": CreditCard, "📚": BookOpen, "📦": Package,
  "🔒": Lock, "🚚": Truck, "⏳": Hourglass, "✓": Check, "◌": CircleDashed, "↻": RotateCw, "≈": Waves, "▦": LayoutGrid, "–": Minus,
  "🧾": Receipt, "✅": CircleCheck, "🔍": Search, "🔎": Search, "🔁": Repeat, "📝": NotebookPen, "🏦": Landmark, "🛒": ShoppingCart,
  "🗂️": FolderOpen, "🗂": FolderOpen, "🕒": Clock, "📄": FileText, "👥": Users, "🏬": Building2, "🏪": Store,
};
function stateIcon(icon: ReactNode) {
  const Icon = typeof icon === "string" ? STATE_ICONS[icon] : undefined;
  if (Icon) return <Icon size={24} strokeWidth={2} aria-hidden />;
  return typeof icon === "string" ? <Inbox size={24} strokeWidth={2} aria-hidden /> : icon;
}

/** What an empty page will hold once it fills, drawn on a colour tile (the redesign, 23 December 2026). Decoration only. */
export type EmptySketch = "rows" | "cards" | "calendar";
export type EmptyTone = "mint" | "apricot" | "sky" | "lilac";
const SKETCH_TONES: EmptyTone[] = ["lilac", "mint", "apricot"];

/** Always drawn, never a photo (goodsArt.tsx): a shop's own photos sit in real rows, where they name a real product. */
function SketchOf({ kind, title, tone }: { kind: EmptySketch; title: string; tone: EmptyTone }) {
  const goods = goodsFor(title);
  const tones = SKETCH_TONES.map((t) => (t === tone ? "sky" : t));
  if (kind === "calendar") return (
    <div className="rp-sketch" data-kind={kind} aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i}><i />{i % 3 !== 2 && <b data-tone={tones[i % 3]} />}{(i === 1 || i === 4) && <b data-tone={tones[(i + 1) % 3]} />}</span>)}
    </div>
  );
  return (
    <div className="rp-sketch" data-kind={kind} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i}>
          <b data-tone={tones[i]}><GoodsArt name={goods[i]} /></b>
          <i /><i />
        </span>
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action, icon, inline, sketch, tone = "sky" }: {
  title: string; description?: string; action?: ReactNode; icon?: ReactNode; inline?: boolean; sketch?: EmptySketch; tone?: EmptyTone;
}) {
  if (inline) {
    return (
      <div className="rp-state" data-inline="" data-icon={icon ? "" : undefined}>
        {icon && <div className="rp-state-icon" aria-hidden="true">{stateIcon(icon)}</div>}
        <div className="rp-state-words">
          <p className="rp-state-title">{title}</p>
          {description && <p className="rp-state-desc">{description}</p>}
          {action}
        </div>
      </div>
    );
  }
  if (sketch) return (
    <div className="rp-first" data-tone={tone}>
      <div className="rp-first-words">
        <h3 className="rp-first-title">{title}</h3>
        {description && <p className="rp-first-desc">{description}</p>}
        {action && <div className="rp-first-do">{action}</div>}
      </div>
      <SketchOf kind={sketch} title={title} tone={tone} />
    </div>
  );
  return (
    <div className="rp-state">
      <div className="rp-state-icon" aria-hidden="true">{stateIcon(icon || "📭")}</div>
      <h3 className="rp-state-title">{title}</h3>
      {description && <p className="rp-state-desc">{description}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="rp-state" role="status" aria-live="polite">
      <div className="rp-spinner" aria-hidden />
      <p className="rp-state-desc">{label}</p>
    </div>
  );
}

/** A page-shaped placeholder (title, a row of figures, a table) shown while a page opens, so the layout doesn't jump when content arrives. */
export function PageSkeleton({ label = "Opening page…" }: { label?: string }) {
  return (
    <div className="rp-page-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="rp-sr-only">{label}</span>
      <div aria-hidden className="rp-page-skeleton-body">
        <div className="rp-skeleton rp-page-skeleton-title" />
        <div className="rp-page-skeleton-figures">
          {[0, 1, 2, 3].map((i) => <div key={i} className="rp-skeleton rp-page-skeleton-figure" />)}
        </div>
        <div className="rp-page-skeleton-table">
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="rp-skeleton rp-page-skeleton-row" />)}
        </div>
      </div>
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", description, onRetry, onLeave }: { title?: string; description?: string; onRetry?: () => void; /** The way out, where the message covers the whole screen. */ onLeave?: () => void }) {
  // plainError starts with what failed, which the title often already says.
  const more = description?.startsWith(`${title}. `) ? description.slice(title.length + 2) : description;
  return (
    <div className="rp-state" data-tone="danger" role="alert">
      <div className="rp-state-icon" aria-hidden="true">{stateIcon("⚠")}</div>
      <h3 className="rp-state-title">{title}</h3>
      {more && <p className="rp-state-desc">{more}</p>}
      {onLeave ? <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {onRetry && <SecondaryButton onClick={onRetry}>Try again</SecondaryButton>}<SecondaryButton onClick={onLeave}>Go back</SecondaryButton>
      </div> : onRetry && <SecondaryButton onClick={onRetry}>Try again</SecondaryButton>}
    </div>
  );
}

export function SaveBar({ dirty, saving, onSave, onDiscard, message }: {
  dirty: boolean; saving?: boolean; onSave: () => void; onDiscard: () => void; message?: string;
}) {
  // The page header's Save (redesign: Save by the title), only in the admin shell and only once something changed.
  const header = useContext(PageActionsSlot);
  if (!dirty) return null;
  return (
    <>
    {header && createPortal(<PrimaryButton onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save"}</PrimaryButton>, header)}
    <div className="rp-savebar" role="region" aria-label="Unsaved changes">
      <span role="status">{message || "You have unsaved changes."}</span>
      <span style={{ display: "flex", gap: 8 }}>
        <SecondaryButton onClick={onDiscard} disabled={saving}>Discard</SecondaryButton>
        <PrimaryButton onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save changes"}</PrimaryButton>
      </span>
    </div>
    </>
  );
}


/* ── SectionHead, TabBar, SyncChip ───────────────────────────────────── */

export function SectionHead({ kicker, title, subcopy, actions, tone }: {
  kicker?: string; title: string; subcopy?: string; actions?: ReactNode; tone?: "muted" | "danger";
}) {
  return (
    <div className="rp-sec-head" data-tone={tone}>
      <div>
        {kicker && <div className="rp-kicker">{kicker}</div>}
        <h2 className="rp-sec-title">{title}</h2>
        {subcopy && <p className="rp-page-desc" style={{ marginTop: 6 }}>{subcopy}</p>}
      </div>
      {actions && <div className="rp-page-actions">{actions}</div>}
    </div>
  );
}

export function TabBar<T extends string>({ tabs, value, onChange, label }: {
  tabs: Array<{ id: T; label: string }>; value: T; onChange: (id: T) => void; label: string;
}) {
  return (
    <div className="rp-tab-bar" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" className="rp-tab-btn" aria-selected={value === t.id}
          onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

/** Shown only when there is something the user could not otherwise know. */
export function SyncChip({ state, onRetry, lastSync }: { state: "offline" | "failed" | "pending" | null; onRetry?: () => void; lastSync?: string }) {
  if (!state) return null;
  const copy = {
    offline: ["⚠", "You're offline", "Changes you make now aren't lost — we keep them on this device and retry when you're back online."],
    failed: ["✕", "Some changes didn't upload", "Nothing is lost — they're saved on this device and we keep retrying."],
    pending: ["↑", "Uploading changes", "Your latest changes are on their way to the cloud."],
  }[state];
  return (
    <div className="rp-sync-chip" data-state={state} role="status" aria-live="polite">
      <span className="rp-sync-ico" aria-hidden="true">{copy[0]}</span>
      <div>
        <div className="rp-sync-title">{copy[1]}</div>
        <div className="rp-sync-detail">{copy[2]}</div>
        {lastSync && <div className="rp-sync-meta">Last upload {lastSync}</div>}
      </div>
      {state === "failed" && onRetry && <PrimaryButton size="lg" onClick={onRetry}>Try again now</PrimaryButton>}
    </div>
  );
}

/* ── ActionMenu: keyboard-accessible overflow menu ───────────────────── */

/** `hint`: a short count or word at the right of the row. `checked`: the row is one of a set of choices (a filter). */
export type MenuAction = { label: string; onSelect: () => void; tone?: "danger"; icon?: ReactNode; hint?: string; checked?: boolean;
  /** Long menus: rows with the same heading sit together under it. */
  group?: string;
  /** What it does, in a few words, under its name in the new menus (pickers/menuLook.tsx knows most of them). */
  line?: string };

/** A ⋯ menu, or with `text` a pill button that names it ("More", "Filter"); `pressed` marks the pill as in use. */
export function ActionMenu({ label, actions, text, pressed, size, primary }: {
  label: string; actions: MenuAction[]; text?: ReactNode; pressed?: boolean; size?: "sm";
  /** The page's one main button is a menu (Home's "+ New"): black, like a PrimaryButton. */
  primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const fresh = useNewMenus();
  // A menu opens leftwards from its button; one whose button sits near the left edge opens rightwards instead.
  const [alignStart, setAlignStart] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useMenuRoom(list, open && !fresh);
  useEffect(() => {
    if (!open) return;
    const box = wrap.current?.getBoundingClientRect();
    // Measured from the page's own edge: the side menu covers whatever opens under it.
    setAlignStart(!!box && box.right - (wrap.current!.closest("main")?.getBoundingClientRect().left ?? 0) < 260);
    const first = wrap.current?.querySelector<HTMLElement>('[role^="menuitem"]');
    (fresh && wrap.current?.querySelector<HTMLElement>('[aria-checked="true"]') || first)?.focus();
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, fresh]);
  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') || []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { setOpen(false); btn.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (fresh && (e.key === "Home" || e.key === "End")) { e.preventDefault(); items.at(e.key === "Home" ? 0 : -1)?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div className="rp-menu-wrap" ref={wrap} onKeyDown={open ? onKey : undefined}>
      {text ? (
        <button ref={btn} type="button" className={`rp-btn ${primary ? "rp-btn-primary" : "rp-btn-secondary"} rp-menu-pill${size === "sm" ? " rp-btn-sm" : ""}`} aria-label={label} aria-haspopup="menu" aria-expanded={open}
          data-pressed={pressed || undefined} onClick={() => setOpen(o => !o)}>
          <span className="rp-menu-pill-text">{text}</span><ChevronDown size={16} aria-hidden />
        </button>
      ) : (
        <IconButton ref={btn} label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <span aria-hidden="true" style={{ fontWeight: 800, letterSpacing: 1 }}>⋯</span>
        </IconButton>
      )}
      {open && fresh && <NewMenu label={label} actions={actions} named={!!text} align={alignStart ? "start" : undefined} onClose={() => setOpen(false)}
        onPick={(a) => { setOpen(false); btn.current?.focus(); a.onSelect(); }} />}
      {open && !fresh && (
        <div ref={list} className="rp-menu rp-menu-fit" role="menu" aria-label={label} data-align={alignStart ? "start" : undefined}>
          {actions.map((a, i) => (<Fragment key={`${a.group || ""}|${a.label}`}>
            {a.group && a.group !== actions[i - 1]?.group && <div className="rp-menu-group" role="presentation">{a.group}</div>}
            <button type="button" role={a.checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={a.checked}
              className="rp-menu-item" data-tone={a.tone} onClick={() => { setOpen(false); btn.current?.focus(); a.onSelect(); }}>
              {a.icon}<span className="rp-menu-item-text">{a.label}</span>{a.hint !== undefined && <span className="rp-menu-hint">{a.hint}</span>}
            </button></Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/** Promise-based replacement for window.confirm: `if (!(await ask({...}))) return;` then render `node`. */
export function useConfirm() {
  const [state, setState] = useState<null | { title: string; message: string; confirmLabel?: string; tone?: "danger" | "plain"; resolve: (v: boolean) => void }>(null);
  // The question on screen. A new ask() answers the one it replaces with "no", so an earlier await never hangs.
  const pending = useRef<((v: boolean) => void) | null>(null);
  const ask = useCallback((opts: { title: string; message: string; confirmLabel?: string; tone?: "danger" | "plain" }) =>
    new Promise<boolean>((resolve) => {
      pending.current?.(false);
      pending.current = resolve;
      setState({ ...opts, resolve });
    }), []);
  const done = (v: boolean) => {
    const resolve = pending.current || state?.resolve;
    pending.current = null;
    resolve?.(v);
    setState(null);
  };
  const node = (
    <ConfirmDialog open={!!state} title={state?.title || ""} message={state?.message || ""} confirmLabel={state?.confirmLabel}
      tone={state?.tone ?? confirmTone(state?.confirmLabel)}
      onConfirm={() => done(true)} onCancel={() => done(false)} />
  );
  return [ask, node] as const;
}

/* ── usePrompt: Riso replacement for window.prompt (returns string | null) ── */
export function usePrompt() {
  const [state, setState] = useState<null | { title: string; label: string; value: string; confirmLabel?: string; resolve: (v: string | null) => void }>(null);
  const ask = useCallback((opts: { title: string; label: string; defaultValue?: string; confirmLabel?: string }) =>
    new Promise<string | null>((resolve) => setState({ title: opts.title, label: opts.label, value: opts.defaultValue || "", confirmLabel: opts.confirmLabel, resolve })), []);
  const done = (v: string | null) => { state?.resolve(v); setState(null); };
  const node = (
    <Dialog open={!!state} onClose={() => done(null)} title={state?.title || ""} size="sm" mark={{ icon: <Pencil size={20} />, tone: "sky" }}
      footer={<>
        <SecondaryButton onClick={() => done(null)}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => done(state?.value ?? "")}>{state?.confirmLabel || "Save"}</PrimaryButton>
      </>}>
      <div className="rp-field">
        <label className="rp-label" htmlFor="rp-prompt-input">{state?.label}</label>
        <input id="rp-prompt-input" className="rp-input" data-autofocus value={state?.value || ""}
          onChange={(e) => setState((s) => (s ? { ...s, value: e.target.value } : s))}
          onKeyDown={(e) => { if (e.key === "Enter") done(state?.value ?? ""); }} />
      </div>
    </Dialog>
  );
  return [ask, node] as const;
}
