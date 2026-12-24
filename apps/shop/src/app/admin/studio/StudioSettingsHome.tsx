import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Eye } from "lucide-react";
import type { ShopMapBlock } from "./settingsMap";

// Presentation-only pieces for Studio's friendlier Style / Text & labels homes.
// They never edit the design themselves; StudioEditor passes the existing editors in as children.

export type HomeCategory = { id: string; title: string; blurb: string; changed?: number; onPage?: boolean };
export type HomeHeading = { id: string; title: string; blurb?: string; advanced?: boolean; band?: string; categories: HomeCategory[] };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ChangedBadge({ count, label = "changed" }: { count?: number; label?: string }) {
  if (!count) return null;
  return <span className="studio-changed-badge"><span aria-hidden="true">● </span>{count} {label}</span>;
}

/**
 * "Where is it on the shop?": a small drawing of a shop page (top, content, bottom, pop-ups, whole-site
 * look). Each block jumps to the heading below that holds those categories. It edits nothing.
 */
export function ShopMap({ blocks }: { blocks: ShopMapBlock[] }) {
  const jump = (heading: string) => {
    const el = document.getElementById(`studio-heading-${heading}`);
    const target = el?.closest("section") ?? el;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.classList.add("studio-flash");
    window.setTimeout(() => target.classList.remove("studio-flash"), 1600);
  };
  return (
    <details className="studio-shop-map">
      <summary>Where is it on the shop? <ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="studio-shop-map-grid">
        {blocks.map((b) => (
          <button key={b.heading} type="button" className="studio-shop-map-block" data-shape={b.shape}
            aria-label={`Jump to ${b.label}`} onClick={() => jump(b.heading)}>
            <b>{b.label}</b><span>{b.note}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

/** Category cards under task headings. Advanced headings stay folded until asked for. */
export function SettingsHome({ headings, onOpen, changedTotal, onOpenChanged, changedNoun = "setting", onShowOnPage, map }: {
  headings: HomeHeading[]; onOpen: (id: string) => void;
  /** The shop drawing shown above the headings (Style only). */
  map?: ShopMapBlock[];
  changedTotal?: number; onOpenChanged?: () => void; changedNoun?: string;
  /** "Show on page": open the page where this category's part appears and select it. */
  onShowOnPage?: (id: string) => void;
}) {
  const [showAdvanced, setShowAdvanced] = useState<Record<string, boolean>>({});
  return (
    <div className="studio-settings-home">
      {map && <ShopMap blocks={map} />}
      {Boolean(changedTotal) && onOpenChanged && (
        <button type="button" className="studio-changed-link" onClick={onOpenChanged}>
          <span><strong>What I've changed</strong><small>{plural(changedTotal!, changedNoun)} {changedTotal === 1 ? "differs" : "differ"} from the default, all in one list</small></span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      {headings.map((h) => {
        const open = !h.advanced || showAdvanced[h.id];
        const changed = h.categories.reduce((n, c) => n + (c.changed || 0), 0);
        return (
          <Fragment key={h.id}>
          {h.band && <h2 className="studio-settings-band">{h.band}</h2>}
          <section className="studio-settings-heading" aria-labelledby={`studio-heading-${h.id}`}>
            <div className="studio-settings-heading-title">
              {h.title ? <h3 id={`studio-heading-${h.id}`}>{h.title}</h3> : <span id={`studio-heading-${h.id}`} className="rp-sr-only">{h.band}</span>}
              {h.advanced && <ChangedBadge count={changed} />}
            </div>
            {h.blurb && <p className="studio-hint">{h.blurb}</p>}
            {h.advanced && (
              <button type="button" className="studio-advanced-toggle" aria-expanded={Boolean(open)}
                onClick={() => setShowAdvanced((s) => ({ ...s, [h.id]: !s[h.id] }))}>
                {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                {open ? "Hide" : "Show"} {h.categories.length} advanced {h.categories.length === 1 ? "category" : "categories"}
              </button>
            )}
            {open && <div className="studio-category-cards">
              {h.categories.map((c) => (
                <div key={c.id} className="studio-category-item">
                  <button type="button" className="studio-category-card" title={c.blurb || undefined} onClick={() => onOpen(c.id)}>
                    <span className="studio-category-card-text"><strong>{c.title}</strong></span>
                    <span className="studio-category-card-side"><ChangedBadge count={c.changed} /><ChevronRight size={15} aria-hidden="true" /></span>
                  </button>
                  {c.onPage && onShowOnPage && <button type="button" className="studio-show-on-page" aria-label={`Show ${c.title} on the page`} title="Show on the page"
                    onClick={() => onShowOnPage(c.id)}><Eye size={16} aria-hidden="true" /></button>}
                </div>
              ))}
            </div>}
          </section>
          </Fragment>
        );
      })}
    </div>
  );
}

/** Title strip at the top of an opened category. The way back is the path above it; `tools` sits beside the title. */
export function CategoryHeader({ title, blurb, tools, extra }: { title: string; blurb?: string; tools?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="studio-category-header">
      <div className="studio-category-title"><h3>{title}</h3>{tools}</div>
      {blurb && <p className="studio-hint">{blurb}</p>}
      {extra}
    </div>
  );
}

/** Where a change goes: every page, or only the open one. Shown only where a page can have its own value. */
export function ScopePill({ scope, pageLabel, pageOnly = true, onScope }: { scope: "all" | "page"; pageLabel: string; pageOnly?: boolean; onScope: (scope: "all" | "page") => void }) {
  return <select className="studio-scope-pill" aria-label="Style scope" data-scope={scope} value={scope} onChange={e => onScope(e.target.value as "all" | "page")}
    title="Which pages your changes here go to">
    <option value="all">All pages</option><option value="page" disabled={!pageOnly}>Only this page: {pageLabel}</option>
  </select>;
}

/** The lists of one category: opening one folds the last, so the panel never grows into one long page. */
const OneOpen = createContext<{ open: string | null; setOpen: (title: string | null) => void } | null>(null);
export function SettingsLists({ first = null, children }: { /** The list that starts open. */ first?: string | null; children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(first);
  return <OneOpen.Provider value={{ open, setOpen }}><div className="studio-lists">{children}</div></OneOpen.Provider>;
}

/**
 * A short list inside a category: its title, what is in it, and the settings once opened. Find anything opens the one that
 * holds the field it jumps to (`focusKey`).
 */
export function SettingsSubsection({ title, count, changed, defaultOpen = false, keys, focusKey, children, noun = "setting", inside }: {
  title: string; count: number; changed?: number; defaultOpen?: boolean;
  keys: string[]; focusKey?: { key: string; nonce: number } | null; children: ReactNode;
  noun?: string; /** The first few names in it, so the right list is found without opening each. */ inside?: string;
}) {
  const [own, setOwn] = useState(defaultOpen);
  const group = useContext(OneOpen), open = group ? group.open === title : own;
  const setOpen = (on: boolean) => group ? group.setOpen(on ? title : null) : setOwn(on);
  const ref = useRef<HTMLElement>(null), clicked = useRef(false);
  useEffect(() => { if (focusKey && keys.includes(focusKey.key)) setOpen(true); }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // The list above it folded, so the one just opened may have moved out of sight.
  useEffect(() => { if (open && clicked.current) ref.current?.scrollIntoView({ block: "nearest" }); clicked.current = false; }, [open]);
  if (!title) return <div className="studio-subsection-body">{children}</div>;
  return (
    <section className="studio-subsection" data-open={open || undefined} ref={ref}>
      <button type="button" className="studio-subsection-toggle" aria-expanded={open} title={plural(count, noun)} onClick={() => { clicked.current = true; setOpen(!open); }}>
        <span className="studio-subsection-name"><b>{title}</b>{inside && !open && <small>{inside}</small>}</span>
        <ChangedBadge count={changed} />
        {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
      </button>
      {open && <div className="studio-subsection-body">{children}</div>}
    </section>
  );
}
