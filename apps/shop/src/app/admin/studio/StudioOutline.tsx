import { SHOP_TZ, shopInstant, isoToTorontoLocal, isNonexistentTorontoTime } from "../../features/site/shopTime";
import { MenuPicture } from "../pickers/MenuRows";
import { sectionTransitions, scheduleIssue, useSectionSchedule } from "../../features/site/sectionSchedule";
import { displayValue } from "../../features/site/dynamicSources";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowRightLeft, Check, ChevronRight, Copy, Eye, EyeOff, GripVertical, LayoutTemplate, Lock, Plus, Trash2 } from "lucide-react";
import { SortableList, SortableRow } from "../dndSortable";
import { getBlocksKey, getBlockFields, getSectionMeta } from "../ThemeEditorExtensions";
import { ActionMenu, IconButton, SelectField, SecondaryButton } from "../riso/components";
import { addChildBlock, freshBlockIds, insertBlockAfter, mapBlock, newId, removeBlock, type Section, type StudioBlock } from "./studioModel";
import { outlineMatches } from "./studioNavigation";
import { updateBlocks } from "./studioWorkflow";
import { moveBlockBy } from "./inspectorState";
import { sectionPreviewNote } from "./sectionStatus";
import { isPagePart, isRequiredPart } from "../../features/site/pageParts";
import { partName, partPhoto, partSays, turnSays } from "./partNames";
import type { SharedBlock } from "../../features/site/sharedBlocks";
import { StudioSearchInput } from "./StudioSearchInput";

/** Extra list tools the editor provides (menus, copy/paste, moving, bulk actions). */
export type OutlineActions = {
  copy: (id: string) => void; paste: (afterId: string) => void; canPaste: boolean;
  copyStyle: (id: string) => void; pasteStyle: (ids: string[]) => void; canPasteStyle: boolean;
  moveToPage: (ids: string[]) => void; saveForReuse: (id: string) => void;
  setVisible: (ids: string[], visible: boolean) => void; remove: (ids: string[]) => void;
  moveBlock: (sectionId: string, blockId: string) => void;
};

/** What a block is, in plain words, for blocks that carry a kind (the Flexible composition ones). */
const BLOCK_KIND_NAMES: Record<string, string> = { text: "Text", image: "Picture", button: "Button", group: "Group" };

// The words the owner typed name the row: a plan's name, a stat's number + label, a testimonial's quote…
const blockWords = (block: any) => {
  const stat = block.value && block.label ? `${displayValue(block.value)} ${displayValue(block.label)}` : "";
  return displayValue(block.title || block.planName || block.question || block.heading || block.name || stat || block.label
    || block.quote || block.caption || block.author || block.alt || block.text || block.note);
};

export function blockLabel(block: any, index: number, fallback = "Block") {
  return String(blockWords(block) || `${fallback} ${index + 1}`);
}

/** A linked shared block's row reads its source's words (else the shared block's name), not "Column 2". */
export function outlineBlockLabel(block: any, index: number, fallback: string, library: SharedBlock[] = []) {
  const source = block?.sharedBlockId ? library.find(item => item.id === block.sharedBlockId) : undefined;
  if (!source) return blockLabel(block, index, fallback);
  return String(blockWords({ ...source.block, ...block }) || source.name || `${fallback} ${index + 1}`);
}

/** "Question" → "Questions", "Gallery" → "Galleries", "Quotes" stays. */
export const plural = (word: string) => /s$/i.test(word) ? word : /[^aeiou]y$/i.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;

/** A section's blocks (and the ones inside a group): drag to reorder, click to edit, ⋯ for the rest. */
/** The small line under a block's name: only when it says something the name and the section don't. */
function blockNote(block: StudioBlock): string {
  const kind = block.sharedBlockId ? "Reusable block" : BLOCK_KIND_NAMES[block.type ?? ""] || "";
  const inside = block.children?.length ? `${block.children.length} inside` : "";
  return [kind, inside].filter(Boolean).join(" · ");
}

export function NestedBlocks({ blocks, section, depth, selectedId, blockId, label, onSelect, onChange, onMoveBlock, library = [] }: {
  blocks: StudioBlock[]; section: Section; depth: number; selectedId: string | null; blockId: string | null;
  label: string; onSelect: (sectionId: string, blockId?: string) => void; onChange: (next: StudioBlock[]) => void;
  onMoveBlock?: (sectionId: string, blockId: string) => void;
  /** design.sharedBlocks, for naming linked placements. */
  library?: SharedBlock[];
}) {
  if (depth >= 3) return null;
  const nameOf = (block: any, i: number, fallback = label) => outlineBlockLabel(block, i, fallback, library);
  /** Its own photo beside its name, so a list of pictures can be told apart. Every row keeps the space once one has a photo. */
  const photos = blocks.map(block => partPhoto(block)), pictured = photos.some(Boolean);
  return <div className="studio-blocks" data-depth={depth}>
    <SortableList items={blocks} getId={(b: any) => b.id} onReorder={onChange}>
      {blocks.map((block: StudioBlock, i: number) => <SortableRow key={block.id} id={block.id}>
        {({ handleProps }) => <>
          <div className="studio-tree-row" data-selected={selectedId === section.id && blockId === block.id} data-hidden={block.hidden}>
            <button {...handleProps} className="studio-grip" title="Drag to reorder this block" aria-label={`Reorder ${nameOf(block, i, "Block")}`}><GripVertical size={13} /></button>
            <button className="studio-tree-label" aria-current={selectedId === section.id && blockId === block.id} onClick={() => onSelect(section.id, block.id)}>
              {pictured && (photos[i] ? <img className="studio-block-photo" src={photos[i]!} alt="" loading="lazy" decoding="async" /> : <span className="studio-block-photo" aria-hidden="true" />)}
              <span>{nameOf(block, i)}{blockNote(block) && <small>{blockNote(block)}</small>}</span>
            </button>
            <IconButton label={block.hidden ? "Show block" : "Hide block"} onClick={() => onChange(mapBlock(blocks, block.id, b => ({ ...b, hidden: !b.hidden })))}>{block.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</IconButton>
            <ActionMenu label={`Actions for ${nameOf(block, i, "Block")}`} actions={[
              ...(i > 0 ? [{ label: "Move up", onSelect: () => onChange(moveBlockBy(blocks, block.id, -1)) }] : []),
              ...(i < blocks.length - 1 ? [{ label: "Move down", onSelect: () => onChange(moveBlockBy(blocks, block.id, 1)) }] : []),
              // The stored placement is copied, so a reusable block stays linked.
              { label: "Duplicate", onSelect: () => { const copy = freshBlockIds(block); onChange(insertBlockAfter(blocks, block.id, copy)); onSelect(section.id, copy.id); } },
              ...(onMoveBlock ? [{ label: "Move to another section…", onSelect: () => onMoveBlock(section.id, block.id) }] : []),
              { label: "Remove", tone: "danger", onSelect: () => onChange(removeBlock(blocks, block.id)) },
            ]} />
          </div>
          {block.children?.length ? <NestedBlocks blocks={block.children} section={section} depth={depth + 1} selectedId={selectedId} blockId={blockId} label={label} onSelect={onSelect} onMoveBlock={onMoveBlock} library={library}
            onChange={children => onChange(mapBlock(blocks, block.id, b => ({ ...b, children })))} /> : null}
          {depth < 2 && block.type === "group" && <button className="studio-insert" onClick={() => {
            const child: StudioBlock = { id: newId(), type: "text", title: "New nested block", body: "" };
            onChange(addChildBlock(blocks, block.id, child)); onSelect(section.id, child.id);
          }}><Plus size={12} /> Add inside {nameOf(block, i)}</button>}
        </>}
      </SortableRow>)}
    </SortableList>
  </div>;
}

export function StudioOutline({ previewAt, onPreviewAt, sections, selectedId, blockId, onSelect, onReorder, onPatch, onAdd, onAddBlock, onDuplicate, onDelete, onToggle, hoveredId, onHover, onRename, actions, device = "desktop", sharedBlocks = [], templateId = "", tools = false, notes = {}, featureNotes = {} }: {
  sections: Section[]; selectedId: string | null; blockId: string | null;
  /** The previewed size, so rows can say when a section is hidden there (or scheduled) and so missing from the preview. */
  device?: string; previewAt?: number; onPreviewAt?: (at?: number) => void;
  /** design.sharedBlocks (linked block names) and the open page template (preview notes). */
  sharedBlocks?: SharedBlock[]; templateId?: string;
  onSelect: (sectionId: string, blockId?: string) => void;
  onReorder: (sections: Section[]) => void; onPatch: (id: string, patch: any) => void;
  onAdd: (index: number) => void; onDuplicate: (id: string) => void;
  /** Opens the block picker for a section (Block library 3.0); without it, Add block adds the section's default block. */
  onAddBlock?: (sectionId: string) => void;
  onDelete: (id: string) => void; onToggle: (id: string) => void;
  /** Section the pointer is over in the preview, and hover reporting back to it. */
  hoveredId?: string | null; onHover?: (sectionId: string | null) => void;
  onRename?: (id: string) => void;
  actions?: OutlineActions;
  /** Shows the search, filter and schedule preview above the list (the panel's ⋯ menu › Find or filter sections). */
  tools?: boolean;
  /** Extra words under a row's name, by section id (where a page's reviews show, for example). */
  notes?: Record<string, string>;
  /** Already-placed sections whose feature is off: kept non-destructively with a quiet badge. */
  featureNotes?: Record<string, { label: string; state: "off" | "turnOn"; settingsPage?: string }>;
}) {
  // Sections picked for bulk actions (Ctrl/⌘-click, Shift-click for a range, or "Select" in a row's menu).
  const [picked, setPicked] = useState<string[]>([]);
  const lastPick = useRef<string | null>(null);
  useEffect(() => { setPicked(p => p.filter(id => sections.some(s => s.id === id))); }, [sections]);
  // The page's built-in parts belong to this page: they can't be copied, moved away or removed, so they aren't picked in bulk.
  const pickable = (id: string) => !isPagePart(sections.find(s => s.id === id)?.type);
  const pick = (id: string, range: boolean) => setPicked(prev => {
    if (!pickable(id)) return prev;
    if (range && lastPick.current) {
      // While searching, a range covers only the rows on screen, never hidden sections in between.
      const rows = visibleRows();
      const a = rows.findIndex(s => s.id === lastPick.current), b = rows.findIndex(s => s.id === id);
      if (a >= 0 && b >= 0) { const span = rows.slice(Math.min(a, b), Math.max(a, b) + 1).map(s => s.id).filter(pickable); return [...new Set([...prev, ...span])]; }
    }
    lastPick.current = id;
    return prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
  });
  const menus = useRef(new Map<string, HTMLDetailsElement>());
  // A row's ··· menu closes when the owner clicks anywhere outside it.
  useEffect(() => {
    const close = (e: PointerEvent) => {
      for (const menu of menus.current.values()) if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const openMenu = (id: string, e: MouseEvent) => {
    const menu = menus.current.get(id); if (!menu) return;
    e.preventDefault(); menu.open = true; menu.querySelector<HTMLButtonElement>("div button")?.focus();
  };
  const [query, setQuery] = useState("");
  useSectionSchedule(sections);
  const [local, setLocal] = useState(() => isoToTorontoLocal(new Date(previewAt ?? Date.now()).toISOString()));
  const [showChanges, setShowChanges] = useState(false);
  const transitions = showChanges ? sectionTransitions(sections) : [];
  const [eventLimit, setEventLimit] = useState(5);
  const instant = shopInstant(local);
  const skipped = isNonexistentTorontoTime(local);
  const [scope, setScope] = useState("all");
  const fr = /^fr/i.test(document.documentElement.lang);
  const searching = Boolean(query.trim()) || scope !== "all";
  const matches = sections.filter(s => {
    if (scope === "sample" && !s.sample) return false;
    if (scope === "hidden" && s.visible !== false) return false;
    if (scope === "issues" && !scheduleIssue(s.settings)) return false;
    if (scope === "scheduled" && !s.settings?.showFrom && !s.settings?.showUntil) return false;
    if (scope === "missing" && s.visible !== false && !sectionPreviewNote(s, device, previewAt, templateId)) return false;
    return outlineMatches(s, query, `${partName(s.type, "")} ${getSectionMeta(s.type)?.label || ""}`);
  });
  const shown = new Set(matches.map(s => s.id));
  const active = picked.filter(id => shown.has(id));
  function resetFilter() { setQuery(""); setScope("all"); }
  // Closing the tools clears them, so the list is never filtered by something out of sight.
  useEffect(() => { if (!tools) { resetFilter(); setShowChanges(false); } }, [tools]);
  function changeFilter(next: string, text: string) {
    setPicked([]);
    lastPick.current = null;
    setScope(next);
    setQuery(text);
  }
  function visibleRows() { return searching ? matches : sections; }
  const previousSelection = useRef(selectedId);
  useEffect(() => {
    if (previousSelection.current === selectedId) return;
    previousSelection.current = selectedId;
    const selected = sections.find(s => s.id === selectedId);
    if (selected && !shown.has(selected.id)) resetFilter();
  }, [selectedId, sections, query, scope]);
  const insert = (index: number) => <button className="studio-insert" onClick={() => onAdd(index)} aria-label={`Add section at position ${index + 1}`}><Plus size={13} aria-hidden="true" /><span>Add a section here</span></button>;
  return <div className="studio-outline">
    {tools && <div className="studio-outline-tools">
      <StudioSearchInput ariaLabel={fr ? "Rechercher des sections et des blocs" : "Search sections and blocks"} placeholder={fr ? "Trouver une section ou un bloc…" : "Find a section or block…"} clearLabel={fr ? "Effacer la recherche" : "Clear search"} value={query} onChange={text => changeFilter(scope, text)} />
      <SelectField label={fr ? "Filtrer les sections" : "Filter sections"} hideLabel value={scope} onChange={e => changeFilter(e.target.value, query)}>
        <option value="all">{fr ? "Toutes les sections" : "All sections"}</option>
        <option value="sample">{fr ? "Contenu de démonstration" : "Sample content"}</option>
        <option value="hidden">{fr ? "Sections masquées" : "Hidden sections"}</option>
        <option value="issues">{fr ? "Horaires à vérifier" : "Schedules to review"}</option>
        <option value="scheduled">{fr ? "Avec un horaire" : "Scheduled sections"}</option>
        <option value="missing">{fr ? "Absentes de cet aperçu" : "Missing from this preview"}</option>
      </SelectField>
      {onPreviewAt && <details className="studio-time-check" onToggle={event => setShowChanges(event.currentTarget.open)}>
        <summary>{fr ? "Aperçu des horaires" : "Preview schedules"}{previewAt !== undefined ? " · " + isoToTorontoLocal(new Date(previewAt).toISOString()).replace("T", " ") : ""}</summary>
        {previewAt !== undefined && <p role="status">{fr ? "Aperçu" : "Preview"} · {new Date(previewAt).toLocaleString(fr ? "fr-CA" : "en-CA", {
          timeZone: SHOP_TZ, year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3, timeZoneName: "short",
        })}</p>}
        <label>{fr ? "Heure de la boutique" : "Shop time"} · {SHOP_TZ}
          <input type="datetime-local" value={local} onChange={e => setLocal(e.target.value)} />
        </label>
        <p className="studio-hint">{fr ? "Seuls les horaires des sections de cet aperçu changent." : "Only section schedules in this preview change."}</p>
        {skipped && <p role="alert">{fr ? "Choisissez une heure valide." : "The clocks skip this time."}</p>}
        <SecondaryButton disabled={!Number.isFinite(instant) || skipped} onClick={() => onPreviewAt(instant)}>{fr ? "Voir à cette heure" : "Preview this time"}</SecondaryButton>
        {previewAt !== undefined && <SecondaryButton onClick={() => onPreviewAt()}>{fr ? "Heure actuelle" : "Use current time"}</SecondaryButton>}
        {transitions.length > 0 && <div className="studio-time-events">
          <strong>{fr ? "Changements sur cette page" : "Changes on this page"}</strong>
          {transitions.slice(0, eventLimit).map(event => {
            const jump = (time: number) => {
              setLocal(isoToTorontoLocal(new Date(time).toISOString()));
              onPreviewAt(time);
            };
            const names = (indices: number[]) => indices.map(index => {
              const item = sections[index];
              return (index + 1) + ". " + ((item as any).label || partName(item.type, getSectionMeta(item.type)?.label || item.type));
            }).join(", ");
            return <div className="studio-time-event" key={event.at}>
              <time dateTime={new Date(event.at).toISOString()}>{new Date(event.at).toLocaleString(fr ? "fr-CA" : "en-CA", {
                timeZone: SHOP_TZ, year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
              })}</time>
              {!!event.starts.length && <span>{fr ? "Début" : "Starts"} · {names(event.starts)}</span>}
              {!!event.ends.length && <span>{fr ? "Fin" : "Ends"} · {names(event.ends)}</span>}
              <div>
                <SecondaryButton size="sm" onClick={() => jump(event.at - 1)} disabled={previewAt === event.at - 1}>{fr ? "Juste avant" : "Just before"}</SecondaryButton>
                <SecondaryButton size="sm" onClick={() => jump(event.at)} disabled={previewAt === event.at}>{fr ? "Juste après" : "Just after"}</SecondaryButton>
              </div>
            </div>;
          })}
          {eventLimit < transitions.length && <SecondaryButton onClick={() => setEventLimit(n => n + 5)}>{fr ? "Afficher plus" : "Show more changes"}</SecondaryButton>}
        </div>}
      </details>}
      <div className="studio-outline-controls"><span role="status">{matches.length} {fr ? "sur" : "of"} {sections.length} sections</span>
      </div>
      {searching && <><p className="studio-hint">{fr ? "Effacez les filtres pour réorganiser la page." : "Matching sections include their blocks. Clear search to reorder the full page."}</p><button className="studio-reset" onClick={() => changeFilter("all", "")}>{fr ? "Effacer les filtres" : "Clear search"}</button></>}
    </div>}
    {actions && active.length > 0 && <div className="studio-bulk-bar" role="toolbar" aria-label="Selected sections">
      <strong>{active.length} selected</strong>
      <button onClick={() => actions.setVisible(active, false)}>Hide</button>
      <button onClick={() => actions.setVisible(active, true)}>Show</button>
      {actions.canPasteStyle && <button onClick={() => actions.pasteStyle(active)}>Paste style</button>}
      <button onClick={() => actions.moveToPage(active)}>Move to page…</button>
      <button onClick={() => { actions.remove(active); setPicked([]); }}>Delete</button>
      <button onClick={() => setPicked(visibleRows().map(s => s.id).filter(pickable))}>Select all</button>
      <button onClick={() => setPicked([])}>Clear</button>
    </div>}
    {sections.length >= 25 && <p role="status" className="studio-hint">{sections.length} sections — consider fewer sections for a faster page.</p>}
    {!searching && insert(0)}
    <SortableList items={sections} getId={s => s.id} onReorder={next => { if (!searching) onReorder(next); }}>
      {sections.map((section, index) => {
        if (!shown.has(section.id)) return null;
        const meta = getSectionMeta(section.type);
        const key = getBlocksKey(section.type);
        const blocks = section.settings[key] || section.settings.blocks || [];
        const supportsBlocks = Boolean(meta?.blockType && getBlockFields(section.type).length);
        const offInfo = featureNotes[section.id];
        const note = offInfo ? `${offInfo.label} is off` : section.type === "PageContentSection" ? "This page's title and text (written in Pages)" : section.visible === false ? "Hidden" : sectionPreviewNote(section, device, previewAt, templateId) || notes[section.id] || "";
        const part = isPagePart(section.type), fixed = isRequiredPart(section.type);
        const name = (section as any).label || partName(section.type, meta?.label);
        const photo = partPhoto(section.settings, blocks), says = (section as any).label ? "" : partSays(section.settings) || turnSays(sections, index);
        const patchBlocks = (fn: (blocks: any[]) => any[]) => onPatch(section.id, updateBlocks(section, key, fn));
        return <div key={section.id}>
          <SortableRow id={section.id} className="studio-tree-section">
            {({ handleProps }) => <>
              <div className="studio-tree-row" data-selected={selectedId === section.id && !blockId} data-hidden={section.visible === false || Boolean(offInfo)}
                data-feature-off={offInfo ? "true" : undefined}
                data-picked={picked.includes(section.id) || undefined}
                data-hovered={hoveredId === section.id} onMouseEnter={() => onHover?.(section.id)} onMouseLeave={() => onHover?.(null)}
                onContextMenu={e => openMenu(section.id, e)}>
                {fixed ? <span className="studio-grip" title="Always on this page. Sections can go above and below it."><Lock size={14} aria-label="Always on this page" /></span>
                  : <button type="button" {...(searching ? {} : handleProps)} disabled={searching} className="studio-grip" title={searching ? "Clear the search to reorder sections" : "Drag to reorder this section"} aria-label={`Reorder ${name}`}><GripVertical size={15} /></button>}
                <button type="button" className="studio-tree-label" aria-current={selectedId === section.id && !blockId} aria-pressed={actions && !part ? picked.includes(section.id) : undefined}
                  onClick={e => { if (actions && !part && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); pick(section.id, e.shiftKey); return; } setPicked([]); onSelect(section.id); }}>
                  {photo ? <img className="studio-row-photo" src={photo} alt="" loading="lazy" decoding="async" /> : <span className="studio-row-photo" aria-hidden="true"><LayoutTemplate size={16} /></span>}
                  <strong>{picked.includes(section.id) && <Check size={12} className="studio-picked-mark" aria-hidden="true" />}{name}{offInfo && <span className="studio-feature-off-pill">Feature off</span>}</strong>
                  {(note || says) && <small>{note || says}</small>}
                </button>
                {!fixed && <IconButton label={section.visible === false ? "Show section" : "Hide section"} onClick={() => onToggle(section.id)}>{section.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>}
                <details className="studio-row-menu" ref={el => { if (el) menus.current.set(section.id, el); else menus.current.delete(section.id); }}
                  onKeyDown={e => {
                    const menu = e.currentTarget as HTMLDetailsElement;
                    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); menu.open = false; menu.querySelector<HTMLElement>("summary")?.focus(); return; }
                    if (!menu.open || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
                    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)"));
                    if (!items.length) return;
                    e.preventDefault();
                    const at = items.indexOf(document.activeElement as HTMLButtonElement);
                    const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
                    items[next]?.focus();
                  }}
                  onClick={e => { if ((e.target as HTMLElement).closest("[role=menuitem]")) (e.currentTarget as HTMLDetailsElement).open = false; }}>
                  <summary aria-haspopup="menu" title={part ? "More actions" : "More actions: move, rename, duplicate, copy, remove"} aria-label={`Actions for ${name}`}>···</summary><div role="menu" aria-label={`Actions for ${name}`}>
                  {!searching && !fixed && <>
                    <button type="button" role="menuitem" disabled={index === 0} onClick={() => {
                      const next = [...sections]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onReorder(next);
                    }}><MenuPicture of="Move up" />Move up</button>
                    <button type="button" role="menuitem" disabled={index === sections.length - 1} onClick={() => {
                      const next = [...sections]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; onReorder(next);
                    }}><MenuPicture of="Move down" />Move down</button>
                  </>}
                  {!searching && <button type="button" role="menuitem" onClick={() => onAdd(index + 1)}><Plus size={13} /> Add a part below</button>}
                  {!part && onRename && <button type="button" role="menuitem" onClick={() => onRename(section.id)}><MenuPicture of="Rename" />Rename</button>}
                  {part && actions?.canPaste && <button type="button" role="menuitem" onClick={() => actions.paste(section.id)}><MenuPicture of="Paste copied section below" />Paste copied section below</button>}
                  {!part && <button type="button" role="menuitem" onClick={() => onDuplicate(section.id)}><Copy size={13} /> Duplicate</button>}
                  {!part && actions && <>
                    <button type="button" role="menuitem" onClick={() => actions.copy(section.id)}><MenuPicture of="Copy section" />Copy section</button>
                    {actions.canPaste && <button type="button" role="menuitem" onClick={() => actions.paste(section.id)}><MenuPicture of="Paste copied section below" />Paste copied section below</button>}
                    <button type="button" role="menuitem" onClick={() => actions.copyStyle(section.id)}><MenuPicture of="Copy style" />Copy style</button>
                    {actions.canPasteStyle && <button type="button" role="menuitem" onClick={() => actions.pasteStyle([section.id])}><MenuPicture of="Paste style" />Paste style</button>}
                    <button type="button" role="menuitem" onClick={() => actions.moveToPage([section.id])}><ArrowRightLeft size={13} /> Move to another page…</button>
                    <button type="button" role="menuitem" onClick={() => actions.saveForReuse(section.id)}><MenuPicture of="Save for reuse" />Save for reuse</button>
                    <button type="button" role="menuitem" onClick={() => pick(section.id, false)}><MenuPicture of="Pick several" />{picked.includes(section.id) ? "Unselect" : "Select for bulk actions"}</button>
                  </>}
                  {!part && <button type="button" role="menuitem" data-removes onClick={() => onDelete(section.id)}><Trash2 size={13} /> Remove</button>}
                </div></details>
                <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
              </div>
              {/* A section's blocks are listed in its own settings; here they show only as search results. */}
              {supportsBlocks && searching && <div>
                {!blocks.length && <p className="studio-hint" data-empty-blocks>This section has no {(meta?.blockLabel || "block").toLowerCase()}s yet, so it shows nothing on the shop. Add one below.</p>}
                <NestedBlocks blocks={blocks} section={section} depth={0} selectedId={selectedId} blockId={blockId} label={meta?.blockLabel || "Block"} onSelect={onSelect} onChange={next => patchBlocks(() => next)} onMoveBlock={actions?.moveBlock} library={sharedBlocks} />
                <SecondaryButton onClick={() => {
                  if (onAddBlock) { onAddBlock(section.id); return; }
                  const block = { ...JSON.parse(JSON.stringify(meta?.blockDefaults || {})), id: newId() };
                  patchBlocks(list => [...list, block]); onSelect(section.id, block.id);
                }}><Plus size={13} /> Add {meta?.blockLabel || "block"}</SecondaryButton>
              </div>}
            </>}
          </SortableRow>
          {!searching && insert(index + 1)}
        </div>;
      })}
    </SortableList>
    {searching && !matches.length && <p className="studio-empty">No sections or blocks match “{query}”.</p>}
    {!sections.length && <p className="studio-empty">Add a part below to put more on this page.</p>}
  </div>;
}
