// All pages (designer step 3, 23 December 2026): the whole website as pictures; click one to change it. It lies over the
// page being designed, which stays loaded underneath. A computer opens it from the page's name in the bar (AllPagesButton);
// on a phone two pictures fit side by side.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, LayoutGrid, PanelsTopLeft, Plus, Search } from "lucide-react";
import { useShopWords } from "../shopWords";
import { STATUS_WORDS, type PageCard, type PageGroup } from "./allPages";
import { PagePicture } from "./PagePicture";
import type { Snap } from "./pageCamera";
import { filterOptions, type PickerOption } from "./templatePicker";

const nameOf = (label?: string) => (!label ? "Choose a page" : label === "Home" ? "Home page" : label === "404" ? "Page not found" : label);

export function AllPagesButton({ current, open, onToggle }: { current?: PickerOption; open: boolean; onToggle: () => void }) {
  return <button type="button" className="studio-picker-trigger" aria-label="Page to edit" aria-expanded={open} title="All your pages" onClick={onToggle}>
    <LayoutGrid size={16} aria-hidden />
    <span className="studio-picker-label">{nameOf(current?.label)}</span>
    <ChevronDown size={14} aria-hidden />
  </button>;
}

export function StudioAllPages(p: {
  groups: PageGroup[]; options: PickerOption[]; current?: PickerOption;
  /** No live shop yet: nothing to say about publishing. */
  beforeShop?: boolean;
  /** The picture of a page as the draft has it now, or null when it can't be drawn. */
  picture: (card: PageCard, wanted: () => boolean) => Promise<Snap | null>;
  onPick: (option: PickerOption) => void; onAddPage: () => void; onClose: () => void;
}) {
  const w = useShopWords(), listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pictures, setPictures] = useState<Record<string, Snap | null>>({});
  const root = useRef<HTMLElement>(null);
  const results = useMemo(() => query.trim() ? filterOptions(p.options, query) : [], [p.options, query]);
  const everyPage = p.options.find(o => o.global);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: "nearest" }); }, [active, listId]);
  useEffect(() => { root.current?.querySelector<HTMLInputElement>("input")?.focus(); }, []);
  // Pictures arrive one by one, in reading order, and stop when the board closes.
  const { picture } = p, cards = p.groups.flatMap(g => g.cards);
  useEffect(() => {
    let open = true;
    for (const card of cards) void picture(card, () => open).then(snap => { if (open) setPictures(was => ({ ...was, [card.id]: snap })); });
    return () => { open = false; };
  }, [picture, cards.map(c => c.id).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  return <section ref={root} className="studio-all-pages" aria-label="All pages" data-studio-all-pages onKeyDown={e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (query) setQuery(""); else p.onClose(); }
  }}>
    <header className="studio-all-pages-head">
      <div><h2>All pages</h2><p>Click one to change it.</p></div>
      <label className="studio-library-search">
        <Search size={16} aria-hidden />
        <input role="combobox" aria-expanded={Boolean(query.trim())} aria-controls={listId} aria-label={w("Find a page, collection or book")} aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
          placeholder={w("Find a page, collection or book")} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
            else if (e.key === "Enter" && results[active]) { e.preventDefault(); p.onPick(results[active]); }
          }} />
      </label>
    </header>
    {query.trim() ? <ul id={listId} role="listbox" aria-label="Pages you can design" className="studio-all-pages-found">
      {results.map((o, i) => <li key={o.id} id={`${listId}-${i}`} role="option" aria-selected={o.id === p.current?.id} data-active={i === active || undefined} className="studio-picker-option"
        onMouseEnter={() => setActive(i)} onClick={() => p.onPick(o)}><span>{o.id === "t:productPage" ? w(o.label) : o.label}</span><small>{w(o.hint || o.group)}</small></li>)}
      {!results.length && <li role="presentation" className="studio-picker-empty">Nothing matches “{query}”.</li>}
    </ul> : p.groups.map(group => <div key={group.id} className="studio-all-pages-group" role="group" aria-label={w(group.label)} data-page-group={group.id}>
      <h3>{w(group.label)}</h3>
      <div className="studio-all-pages-grid">
        {group.cards.map(card => <button key={card.id} type="button" className="studio-page-card" data-page-card={card.id} aria-current={card.option.id === p.current?.id ? "page" : undefined} onClick={() => p.onPick(card.option)}>
          <span className="studio-page-shot" data-waiting={!(card.id in pictures) || undefined}>{pictures[card.id] ? <PagePicture snap={pictures[card.id]} /> : card.id in pictures ? <PanelsTopLeft size={26} aria-hidden /> : null}</span>
          <span className="studio-page-name"><strong>{w(nameOf(card.label))}</strong>{!p.beforeShop && <small data-status={card.status}>{STATUS_WORDS[card.status]}</small>}</span>
        </button>)}
        {group.id === "product" && <button type="button" className="studio-page-card" data-add-page onClick={p.onAddPage}>
          <span className="studio-page-shot studio-page-new"><Plus size={20} aria-hidden /><strong>Add a page</strong></span>
        </button>}
        {group.id === "product" && everyPage && <button type="button" className="studio-page-card" data-every-page onClick={() => p.onPick(everyPage)}>
          <span className="studio-page-shot studio-page-new"><PanelsTopLeft size={20} aria-hidden /><strong>Header and footer</strong><small>On every page</small></span>
        </button>}
      </div>
    </div>)}
  </section>;
}
