import { useShopWords } from "../shopWords";
import { useState, type ReactNode } from "react";
import { ChevronRight, Eye, EyeOff, Lock, MessageSquare, Palette, PanelBottom, PanelTop, Plus } from "lucide-react";
import { IconButton } from "../riso/components";
import { headerViewOf } from "./headerPanel";
import { footerViewOf } from "./footerPanel";
import { STUDIO_OVERLAYS, type PageStructure, type StructureItem } from "./pageStructure";
import type { StudioOverlay } from "../../features/site/studioOverlay";
import { groupLabel, type SectionGroupKey } from "../../features/site/sectionGroups";

/** Hide/show state of a built-in region at the size being previewed (null = not a region). */
export type RegionToggle = { visible: boolean; required: boolean } | null;

type Props = {
  structure: PageStructure | null;
  hoverKey: string | null;
  /** The part open in the inspector. */
  selectedKey?: string | null;
  deviceLabel: string;
  pageLabel: string;
  showGlobal: boolean;
  /** The shared section group being edited while `showGlobal`. */
  group: SectionGroupKey;
  /** How many sections each shared group has. */
  groupCounts: Record<string, number>;
  onHover: (key: string | null) => void;
  onOpen: (item: StructureItem) => void;
  /** Opens "Header and menu": its layouts, pieces and menu links in one panel (StudioHeaderPart.tsx). */
  onHeader: () => void;
  onFooter: () => void;
  onOverlay: (overlay: StudioOverlay | "close") => void;
  /** Pop-overs this design doesn't draw (the full-screen phone menu while its switch is off). */
  hiddenOverlays?: string[];
  onOpenTarget: (target: string, label: string) => void;
  regionState: (region: string) => RegionToggle;
  onToggleRegion: (region: string, visible: boolean) => void;
  onGlobal: (group: SectionGroupKey) => void;
  onPage: () => void;
  /** Opens Add section at the end of the list. */
  onAddSection: () => void;
  /** The page's built-in parts are rows of its section list (the product page), so there is no row for the page as a whole. */
  partsInList?: boolean;
  /** The page's sections (the sortable outline). */
  children: ReactNode;
};

/** Every row of the thank-you page starts with the page's own name, which hid the part's: "Order summary" is enough there. */
const shortPart = (label: string) => label.replace(/^Order confirmation: ([a-z])/i, (_, first: string) => first.toUpperCase());

/**
 * The Page panel: everything on the page in one tree — Header, the page's own content
 * (built-in parts plus sections), Footer and pop-overs. Rows and the preview highlight each
 * other on hover; choosing a row opens its settings.
 */
export function StudioStructure(p: Props) {
  const w = useShopWords();
  const s = p.structure;
  // Parts that hold smaller parts (a newsletter box: heading, form, button) start folded, so the list stays short.
  const [opened, setOpened] = useState<string[]>([]);
  // "Style" / "Words": jump straight to the Style category or Text & labels group behind a part.
  const actions = (name: string, target: string): ReactNode => {
    const label = w(name);
    const parts = target.split("|");
    const style = parts.find(t => t.startsWith("style:"));
    const words = parts.find(t => t.startsWith("copy:"));
    if (!style && !words) return null;
    return <span className="studio-structure-actions">
      {style && <button type="button" aria-label={`Style settings for ${label}`} onClick={() => p.onOpenTarget(style, name)}>Style</button>}
      {words && <button type="button" aria-label={`Words for ${label}`} onClick={() => p.onOpenTarget(words, name)}>Words</button>}
    </span>;
  };
  const row = (item: StructureItem, depth = 0, lead?: ReactNode): ReactNode => {
    const toggle = item.region ? p.regionState(item.region) : null;
    const off = toggle?.visible === false;
    const open = opened.includes(item.key);
    const note = [
      item.count > 1 ? `${item.count} on this page` : "",
      off ? `Hidden on ${p.deviceLabel.toLowerCase()}` : item.hidden ? `Not showing on ${p.deviceLabel.toLowerCase()} right now` : "",
    ].filter(Boolean).join(" · ");
    return <div key={item.key}>
      <div className="studio-tree-row studio-structure-row" data-hovered={p.hoverKey === item.key} data-selected={p.selectedKey === item.key} data-hidden={off}
        style={depth ? { paddingLeft: depth * 16 } : undefined}
        onMouseEnter={() => p.onHover(item.key)} onMouseLeave={() => p.onHover(null)}>
        {lead ?? (item.children.length > 0
          ? <button type="button" className="studio-expand" aria-expanded={open} aria-label={`Parts inside ${w(item.label)}`} title={open ? "Hide the parts inside" : `Show the ${item.children.length === 1 ? "part" : `${item.children.length} parts`} inside`} onClick={() => setOpened(list => open ? list.filter(k => k !== item.key) : [...list, item.key])}><ChevronRight size={14} aria-hidden="true" /></button>
          : <span className="studio-expand" aria-hidden="true" />)}
        <button className="studio-tree-label" title={w(item.label)} aria-current={p.selectedKey === item.key || undefined} onClick={() => p.onOpen(item)} onFocus={() => p.onHover(item.key)} onBlur={() => p.onHover(null)}>
          {lead ? item.label.replace("Page background, colours & fonts", "Page colours and fonts") : shortPart(w(item.label))}
          {note && <small>{note}</small>}
        </button>
        {toggle && (toggle.required
          ? <span className="studio-structure-lock" title="Shoppers need this to buy or stay informed, so it can be restyled but not hidden."><Lock size={13} aria-label="Always shown" /></span>
          : <IconButton label={off ? `Show ${w(item.label)} on ${p.deviceLabel.toLowerCase()}` : `Hide ${w(item.label)} on ${p.deviceLabel.toLowerCase()}`}
              onClick={() => p.onToggleRegion(item.region, !off)}>{off ? <EyeOff size={13} /> : <Eye size={13} />}</IconButton>)}
        <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </div>
      {open && item.children.map(child => row(child, depth + 1))}
    </div>;
  };

  // Shared section groups (every page): each one is offered where it appears on the page.
  const groupButton = (key: SectionGroupKey, text: string) => !(p.showGlobal && p.group === key) &&
    <button className="studio-structure-switch" onClick={() => p.onGlobal(key)}>{text} ({p.groupCounts[key] || 0})</button>;

  const name = (icon: ReactNode, text: string) => <summary>{icon}<span>{text}</span><ChevronRight className="studio-row-go" size={16} aria-hidden="true" /></summary>;

  const footerKey = s?.footer.find(i => i.label === "Footer")?.key || null;
  const headerKey = s?.header.find(i => i.label === "Header")?.key || null;
  // The announcement sits above the header on the page, but it is one of the header's pieces; the sign-up above the footer is the footer's.
  const pagePart = (i: StructureItem) => headerViewOf(i) !== "announcement" && i.label !== "Newsletter box";
  const pageParts = s?.page.filter(pagePart), mainParts = s?.main.filter(pagePart) ?? [];
  return <div className="studio-structure">
    <div className="studio-structure-group">
      <button type="button" className="studio-structure-part" data-studio-header-open onClick={p.onHeader}
        onMouseEnter={() => p.onHover(headerKey)} onMouseLeave={() => p.onHover(null)} onFocus={() => p.onHover(headerKey)} onBlur={() => p.onHover(null)}>
        <span className="studio-row-photo" aria-hidden="true"><PanelTop size={16} /></span><span>Header and menu</span><ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </button>
      {/* Checkout and other pages with a top of their own list its parts here. */}
      {s?.header.filter(i => !headerViewOf(i)).map(i => row(i))}
      {(p.groupCounts.headerSections || 0) > 0 && groupButton("headerSections", "Under the header, every page")}
    </div>

    <section className="studio-structure-page" aria-label={p.showGlobal ? `Every page · ${groupLabel(p.group)}` : "On this page"}>
      {p.showGlobal && <p className="studio-structure-sub">{`Every page · ${groupLabel(p.group)}`}</p>}
      {p.showGlobal
        ? <button className="studio-structure-switch" onClick={p.onPage}>← Back to {p.pageLabel}</button>
        : <>
          {s && mainParts.length > 0 && <div className="studio-structure-builtin">
            {mainParts.map(i => row(i))}
          </div>}
        </>}
      {p.children}
      <button type="button" className="studio-add-section" onClick={p.onAddSection}><span className="studio-row-photo" aria-hidden="true"><Plus size={16} /></span> Add a part</button>
    </section>

    <div className="studio-structure-group">
      <button type="button" className="studio-structure-part" data-studio-footer-open onClick={p.onFooter}
        onMouseEnter={() => p.onHover(footerKey)} onMouseLeave={() => p.onHover(null)} onFocus={() => p.onHover(footerKey)} onBlur={() => p.onHover(null)}>
        <span className="studio-row-photo" aria-hidden="true"><PanelBottom size={16} /></span><span>Footer</span><ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </button>
      {/* Checkout and other pages with a bottom of their own list its parts here. */}
      {s?.footer.filter(i => !footerViewOf(i)).map(i => row(i))}
      {(p.groupCounts.globalSections || 0) > 0 && groupButton("globalSections", "Above the footer, every page")}
    </div>

    {/* The page as a whole is a setting, not a place on it: after the parts. */}
    {!p.showGlobal && !p.partsInList && pageParts && pageParts.length > 0 && <div className="studio-structure-group studio-structure-whole">{pageParts.map(i => row(i, 0, i.children.length ? undefined : <span className="studio-row-photo" aria-hidden="true"><Palette size={16} /></span>))}</div>}
    <details className="studio-structure-group">
      {name(<span className="studio-row-photo" aria-hidden="true"><MessageSquare size={16} /></span>, "Pop-ups")}
      <p className="studio-hint">Open one in the preview to see and style it.</p>
      {groupButton("overlaySections", "Pop-up sections")}
      {STUDIO_OVERLAYS.filter(o => !p.hiddenOverlays?.includes(o.id)).map(o => <div key={o.id} className="studio-tree-row studio-structure-row">
        <button className="studio-tree-label" onClick={() => o.id === "cart" ? p.onOverlay("cart") : p.onOpenTarget(o.target.split("|")[0], o.label)}>{o.label}</button>
        {actions(o.label, o.target)}
        <button className="studio-structure-open" aria-label={`Open in preview: ${o.label}`} title="Open in preview" onClick={() => p.onOverlay(o.id)}>Open</button>
      </div>)}
      {s && s.overlay.length > 0 && <><p className="studio-structure-sub">Open in the preview now</p>{s.overlay.map(i => row(i))}</>}
      <button className="studio-structure-switch" onClick={() => p.onOverlay("close")}>Close pop-ups</button>
    </details>
  </div>;
}

