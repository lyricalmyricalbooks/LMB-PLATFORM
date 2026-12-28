import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { StudioCopyField } from "./StudioCopyField";
import { StudioProductRow } from "./StudioProductRow";
import { BackPill, MoreChoices, PanelPages, SettingValues, TopicSettings, topicHint, type MoreGroup } from "./StudioMoreChoices";
import { wordsShown, type ElementRef, type ElementTabs, type PickedField } from "./elementCatalog";
import { topicsFor } from "./settingTopics";
import { SampleNote, samplesForKeys, samplesOf } from "./settingSamples";
import { fieldName } from "./fieldName";
import { useShopWords } from "../shopWords";
import { TARGET_LABELS } from "./targetLabels";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";
import { StudioSearchInput } from "./StudioSearchInput";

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
  
  /** Returns to the Page outline (the list of parts and sections), closing this part. */
  onBack?: () => void;
  /** Where that goes, on the way-back button ("Home page"). */
  backLabel?: string;
  /** The part's own everyday controls (Photos and buying: its layouts and pieces). With these, every tab waits under More choices. */
  lead?: ReactNode;
  /** Settings shown with the everyday controls, so they aren't listed twice. */
  leadKeys?: string[];
  /** Under everything else: the way to the page this part belongs to. */
  foot?: ReactNode;
  /** More groups after the usual ones ("Smaller parts inside"). */
  moreGroups?: MoreGroup[];
  /** A topic to open, asked for elsewhere (the right click menu). */
  openAt?: string; onOpenedAt?: () => void;
  /** A piece inside a part: its way back shows on phones too, beside the close button. */
  inside?: boolean;
  /** The part is one and the same on every page (the header), so there is no "this page only". */
  everyPage?: boolean;
};

/**
 * One inspector for a built-in part of the page: its words or its everyday controls first ("Basics"), then every
 * other setting under More choices, in topics named after what is on the page. The same controls as Style and Text & labels, so changes, resets and undo match.
 */
export function StudioElementInspector(p: Props) {
  const w = useShopWords(), now = useContext(SettingValues);
  const topics = useMemo(() => topicsFor(p.tabs.topicsId || p.element.label, [...p.tabs.style, ...p.tabs.layout, ...p.tabs.visibility].filter(x => !p.leadKeys?.includes(x.field.key))), [p.tabs, p.element.label, p.leadKeys]);
  // A part's own words are its basics. A part with neither opens on its topics.
  const wordsFirst = p.lead === undefined && p.tabs.words.length > 0, basics = p.lead !== undefined || wordsFirst;
  const [group, setGroup] = useState<string | null>(null);
  const [asked, setMore] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => { setGroup(null); setMore(false); setSearch(""); }, [p.element.key]);
  useEffect(() => { if (p.openAt === undefined) return; setMore(true); setGroup(p.openAt || null); p.onOpenedAt?.(); }, [p.openAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<HTMLElement>(null);
  // The next thing opens from its top, also where the panel is a sheet that scrolls as a whole (phones).
  useEffect(() => {
    const box = ref.current;
    for (const el of [box, box?.querySelector(".studio-inspector-body"), box?.parentElement]) if (el) el.scrollTop = 0;
  }, [p.element.key, group, asked]);

  const q = search.trim().toLowerCase();
  const say = (x: PickedField) => w(x.field.short || fieldName(x.field.label, x.field.key).name);
  // Clicked on one of many words: that one is on top. Worked out once per click, so typing never moves the box being typed in.
  const clicked = useMemo(() => ((p.lead !== undefined || p.tabs.words.length > 4) && p.element.said ? wordsShown(p.tabs.words, p.design, p.element.said).map(f => f.key) : []), [p.element.key, p.element.said]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = p.tabs.words.filter(f => !q || `${f.label} ${f.default} ${f.key}`.toLowerCase().includes(q));
  const word = (f: typeof words[number]) => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />;
  // A part that opens on its own controls (a page, the bag) still answers a click on words: those words come before them.
  const said = !wordsFirst && clicked.length > 0 ? p.tabs.words.filter(f => clicked.includes(f.key)) : [];
  const wordsBody = () => <>
    {!p.tabs.wordsNarrowed && <p className="studio-hint">Every word for {p.tabs.copyGroups.join(" and ")}.</p>}
    {!q && !said.length && clicked.length > 0 && <>
      <div data-words-clicked>{words.filter(f => clicked.includes(f.key)).map(word)}</div>
      <h3 className="studio-words-rest">Other words here</h3>
    </>}
    {words.filter(f => q || said.length || !clicked.includes(f.key)).map(word)}
    <p className="studio-hint">These words change everywhere they are used{p.tabs.required && !p.lead ? ". Shoppers need this part, so it can't be hidden" : ""}.</p>
  </>;
  const found = q ? topics.flatMap(t => t.fields).filter(x => `${x.field.label} ${x.field.short || ""} ${x.field.key}`.toLowerCase().includes(q)) : [];
  const links = p.element.target.split("|").filter(t => /^(menus:|pages)/.test(t));
  // Words are the same on every page; the look can be for all pages or only this one, so the choice sits with the look.
  const scope = topics.length > 0 && !p.everyPage ? <div className="studio-edit-context">
    <span>Changes are for</span>
    <select className="studio-scope-pill" data-scope={p.scope} aria-label="Changes apply to" value={p.scope} onChange={e => p.onScope(e.target.value as "all" | "page")}>
      <option value="all">All pages</option>
      <option value="page">Only this page: {p.pageLabel}</option>
    </select>
  </div> : undefined;
  const sized = p.deviceLabel !== "Desktop" ? <p className="studio-hint" data-sized>You are looking at the {p.deviceLabel.toLowerCase()} size. Sizes left blank follow the larger one.</p> : undefined;
  const groups: MoreGroup[] = [
    ...(p.tabs.words.length && !wordsFirst ? [{ id: "words", title: "Words", hint: "What this part says", icon: "words" as const, render: wordsBody }] : []),
    ...topics.map((t): MoreGroup => ({ id: t.id, title: t.title, icon: t.icon, hint: topicHint(t, say), changed: now ? t.fields.filter(x => now.changed(x.field)).length : 0,
      render: () => <TopicSettings topic={t} renderField={p.renderField} note={sized} /> })),
    ...(p.moreGroups || []),
  ];
  const more = groups.length > 0 && (asked || !basics), open = more ? groups.find(g => g.id === group) : undefined;
  const samples = samplesOf(p.tabs.topicsId, open?.id) || samplesForKeys((open && topics.find(t => t.id === open.id)?.fields || []).map(x => x.field.key));
  const name = p.element.label || "Page part", many = topics.reduce((n, t) => n + t.fields.length, 0) > 8;

  return <aside ref={ref as any} className="studio-inspector studio-element-inspector"
    aria-label={`${p.element.label} settings`} tabIndex={-1} data-studio-element-inspector>
    <div className="studio-inspector-top">
      {open ? <BackPill label={name} onClick={() => setGroup(null)} /> : p.onBack && p.inside && <BackPill label={p.backLabel || "The page"} onClick={p.onBack} />}
    </div>
    <header className="studio-inspector-head">
      <h2>{open ? open.title : name}</h2>
    </header>
    {basics && groups.length > 0 && !open && <PanelPages label={name} open={more} onOpen={on => { setMore(on); setGroup(null); setSearch(""); }} />}
    {p.tabs.required && !open && p.lead === undefined && (more || !wordsFirst) && <p className="studio-element-note"><Lock size={12} aria-hidden="true" /> Shoppers need this part, so it can be restyled but not hidden.</p>}
    <div className="studio-inspector-body">
      {!more && <StudioProductRow />}
      {samples && <SampleNote key={samples[0].says} choices={samples} />}
      {!more && said.length > 0 && <section className="studio-choice studio-said" data-words-clicked>
        <h3>The words you clicked</h3>
        {said.map(word)}
      </section>}
      {!more && p.lead}
      {!basics && !groups.length && <p className="studio-hint">This part is edited elsewhere. Use the links below.</p>}
      {!more && wordsFirst && <>
        {p.tabs.words.length > 8 && <StudioSearchInput ariaLabel="Search words settings" placeholder="Find words…" value={search} onChange={setSearch} />}
        <div className="studio-element-first" data-element-group="words">{wordsBody()}</div>
        {q && !words.length && <p className="studio-empty">No words match “{search}”.</p>}
      </>}
      {more && <MoreChoices label={name} groups={groups} group={open ? open.id : null} onGroup={setGroup} foot={scope}
        top={many && <StudioSearchInput ariaLabel="Search this part's settings" placeholder="Find a setting…" value={search} onChange={setSearch} />}
        results={q ? <div className="studio-topic">{found.map(x => p.renderField(x.field.short ? { ...x, field: { ...x.field, short: undefined } } : x))}{!found.length && <p className="studio-empty">No settings match “{search}”.</p>}</div> : undefined} />}
      {!open && p.foot}
      {!open && p.lead === undefined && <div className="studio-element-links">
        {/* A whole-page part spans several categories (colours, fonts, spacing): one button each, so "Space between sections" opens Layout & spacing. */}
        {p.tabs.styleGroups.length > 1 && !p.element.region
          ? p.tabs.styleGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(`style:${g}`)}>{styleGroupTitle(g)} in Every setting</button>)
          : p.tabs.styleGroups.length > 0 && <button type="button" className="studio-link-button" onClick={p.onOpenTheme}>Open in Every setting</button>}
        {p.tabs.copyGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenText(g)}>All words: {g}</button>)}
        {links.map(t => <button key={t} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(t)}>{TARGET_LABELS[t] || t}</button>)}
      </div>}
    </div>
  </aside>;
}

function styleGroupTitle(id: string): string {
  return EXTRA_STYLE_CATEGORIES[id]?.title || STYLE_GROUPS.find(g => g.id === id)?.title || id;
}
