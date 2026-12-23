import { useEffect, useRef, useState, type ReactNode } from "react";
import { Lock, X } from "lucide-react";
import { IconButton, useFocusTrap } from "../riso/components";
import { StudioCopyField } from "./StudioCopyField";
import { BackPill, MoreChoices, type MoreGroup } from "./StudioMoreChoices";
import { visibleTabs, type ElementRef, type ElementTabId, type ElementTabs, type PickedField } from "./elementCatalog";
import { TARGET_LABELS } from "./targetLabels";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";

type Props = {
  element: ElementRef;
  /** Where the part sits ("Header", "Footer"…), shown as a breadcrumb. */
  path: string[];
  tabs: ElementTabs;
  design: any;
  /** Published shop settings (Text & labels defaults that come from the shop's own text). */
  settings?: any;
  deviceLabel: string;
  scope: "all" | "page";
  pageLabel: string;
  onScope: (scope: "all" | "page") => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  onOpenTheme: () => void;
  onOpenText: (group: string) => void;
  onOpenTarget: (target: string) => void;
  onClose: () => void;
  /** Returns to the Page outline (the list of parts and sections), closing this part. */
  onBack?: () => void;
  /** Where that goes, on the way-back button ("Home page"). */
  backLabel?: string;
  /** The part's own everyday controls (Photos and buying: its layouts and pieces). With these, every tab waits under More choices. */
  lead?: ReactNode;
  /** Settings shown with the everyday controls, so they aren't listed twice. */
  leadKeys?: string[];
  /** More groups after the usual ones ("Smaller parts inside"). */
  moreGroups?: MoreGroup[];
  /** A piece inside a part: its way back shows on phones too, beside the close button. */
  inside?: boolean;
  /** The part is one and the same on every page (the header), so there is no "this page only". */
  everyPage?: boolean;
};

/** The groups under More choices, in plain words. */
const GROUP_WORDS: Record<ElementTabId, { title: string; hint: string }> = {
  words: { title: "Words", hint: "What this part says" },
  style: { title: "Colours and type", hint: "Colours, lettering, borders" },
  layout: { title: "Spacing and size", hint: "Room around it, height, width" },
  visibility: { title: "Show or hide", hint: "On computers, tablets and phones" },
};

/**
 * One inspector for a built-in part of the page: its words first, then its style, layout and visibility under More choices,
 * using the same controls as Style and Text & labels (so changes, resets and undo match).
 */
export function StudioElementInspector(p: Props) {
  const available = visibleTabs(p.tabs);
  // The part's own words show straight away. A part with no words shows its first group instead.
  const first = p.lead !== undefined ? null : available[0] || null;
  const rest = available.filter(id => id !== first);
  const [group, setGroup] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => { setGroup(null); setMore(false); setSearch(""); }, [p.element.key]);
  const [overlay, setOverlay] = useState(() => !!window.matchMedia?.("(max-width: 767px)").matches);
  const ref = useRef<HTMLElement>(null);
  // The next thing opens from its top, also where the panel is a sheet that scrolls as a whole (phones).
  useEffect(() => {
    const box = ref.current;
    for (const el of [box, box?.querySelector(".studio-inspector-body"), box?.parentElement]) if (el) el.scrollTop = 0;
  }, [p.element.key]);
  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 767px)");
    if (!media) return;
    const update = () => setOverlay(media.matches); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useFocusTrap(ref as any, overlay, p.onClose);

  const q = search.trim().toLowerCase();
  const count = first === "words" ? p.tabs.words.length : first ? p.tabs[first].length : 0;
  const words = p.tabs.words.filter(f => !q || `${f.label} ${f.default} ${f.key}`.toLowerCase().includes(q));
  const settings = (id: Exclude<ElementTabId, "words">, find = "") => p.tabs[id].filter(x => !p.leadKeys?.includes(x.field.key)).filter(x => !find || `${x.field.label} ${x.field.key}`.toLowerCase().includes(find));
  const body = (id: ElementTabId, find = "") => id === "words" ? <>
    <p className="studio-hint">{p.tabs.wordsNarrowed ? "The words shown in this part." : `All words for ${p.tabs.copyGroups.join(" and ")}.`} Changes apply to every page.</p>
    {words.map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}
  </> : <>
    {id === "layout" && <p className="studio-hint">Sizes and spacing for the {p.deviceLabel.toLowerCase()} preview. Blank values follow the larger size.</p>}
    {settings(id, find).map(x => p.renderField(x))}
  </>;
  const none = Boolean(q) && first !== null && (first === "words" ? !words.length : !settings(first, q).length);
  const links = p.element.target.split("|").filter(t => /^(menus:|pages)/.test(t));
  // Words are the same on every page; the look can be for all pages or only this one, so the choice sits with the look.
  const scope = <div className="studio-edit-context" role="status">
    <strong>{p.deviceLabel} preview</strong>
    <label className="studio-scope">Changes apply to
      <select aria-label="Changes apply to" value={p.scope} onChange={e => p.onScope(e.target.value as "all" | "page")}>
        <option value="all">All pages</option>
        <option value="page">This page only: {p.pageLabel}</option>
      </select>
    </label>
  </div>;

  return <aside ref={ref as any} className="studio-inspector studio-element-inspector" role={overlay ? "dialog" : undefined} aria-modal={overlay || undefined}
    aria-label={`${p.element.label} settings`} tabIndex={-1} data-studio-element-inspector>
    <div className="studio-inspector-top">
      {p.onBack && (!overlay || p.inside) && <BackPill label={p.backLabel || "The page"} onClick={p.onBack} />}
      {overlay && <IconButton label="Close settings" onClick={p.onClose}><X size={17} /></IconButton>}
    </div>
    <header className="studio-inspector-head">
      <h2>{p.element.label || "Page part"}</h2>
    </header>
    {first && first !== "words" && scope}
    {p.tabs.required && <p className="studio-element-note"><Lock size={12} aria-hidden="true" /> Shoppers need this part, so it can be restyled but not hidden.</p>}
    <div className="studio-inspector-body">
      {p.lead}
      {!available.length && p.lead === undefined && <p className="studio-hint">This part is edited elsewhere — use the links below.</p>}
      {count > 8 && <input className="studio-search" aria-label={`Search ${first} settings`} placeholder="Find a setting…" value={search} onChange={e => setSearch(e.target.value)} />}
      {first && <div className="studio-element-first" data-element-group={first}>{body(first, q)}</div>}
      {none && <p className="studio-empty">No settings match “{search}”.</p>}
      <MoreChoices label={p.element.label || "this part"} groups={[
        ...rest.filter(id => id === "words" || settings(id).length > 0).map(id => ({ id, ...GROUP_WORDS[id], render: () => body(id) })), ...(p.moreGroups || [])]}
        top={first === "words" || !p.everyPage && p.lead !== undefined && rest.some(id => id !== "words") ? scope : undefined} open={more} onOpen={on => { setMore(on); if (!on) setGroup(null); }} group={group} onGroup={setGroup} />
      {p.lead === undefined && <div className="studio-element-links">
        {/* A whole-page part spans several categories (colours, fonts, spacing): one button each, so "Space between sections" opens Layout & spacing. */}
        {p.tabs.styleGroups.length > 1 && !p.element.region
          ? p.tabs.styleGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(`style:${g}`)}>Open {styleGroupTitle(g)} in Style</button>)
          : p.tabs.styleGroups.length > 0 && <button type="button" className="studio-link-button" onClick={p.onOpenTheme}>Open in Style</button>}
        {p.tabs.copyGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenText(g)}>All words: {g}</button>)}
        {links.map(t => <button key={t} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(t)}>{TARGET_LABELS[t] || t}</button>)}
      </div>}
    </div>
  </aside>;
}

function styleGroupTitle(id: string): string {
  return EXTRA_STYLE_CATEGORIES[id]?.title || STYLE_GROUPS.find(g => g.id === id)?.title || id;
}
