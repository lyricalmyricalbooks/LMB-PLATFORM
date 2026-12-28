import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { useShopWords } from "../shopWords";
import { ChevronRight, Plus, Search, X } from "lucide-react";
import { Dialog } from "../riso/components";
import { normalizeSearchText, paletteGroups, planQuery, pushRecent, suggestSearches, warmSearchIndex, type SearchEntry } from "./studioSearch";
import { oneSmallPiece, plainName, PLACE_ENTRIES, placesFor, shortTrail, SHOP_ONLY_PLACES } from "./studioPlaces";
import { knownAnswers, partsToAdd } from "./studioAnswers";
import { filterPlace, type StudioFeatures } from "./studioFeatures";

const RECENT_KEY = "studio-find-recent";
const readRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; }
  catch { return []; }
};
const writeRecent = (list: string[]) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* storage blocked */ } };

/** Results shown before "Show more". */
const FIRST = 8;
/** A page of the shop admin outside the designer. `named`: what was typed is its own name or everyday word. */
export type Elsewhere = { place: string; label: string; where: string; named: boolean };
type Group = { title: string; entries: SearchEntry[]; note?: string };

/** What a query finds, in the order an owner needs it: places, then settings and words, then single small pieces. */
export function findGroups(index: SearchEntry[], query: string, options: { context: SearchEntry[]; recent: string[]; all?: boolean; beforeShop?: boolean; features?: StudioFeatures; parts?: { type: string; label: string }[]; elsewhere?: (words: string) => Elsewhere[] }): { groups: Group[]; more: number } {
  const placeEntries = PLACE_ENTRIES.flatMap(e => {
    if (e.target.type !== "place") return [e];
    if (options.beforeShop && SHOP_ONLY_PLACES.has(e.target.go)) return [];
    if (!options.features) return [e];
    const next = filterPlace(options.features, { title: e.title, go: e.target.go, page: e.target.page });
    return next ? [{ ...e, target: { type: "place" as const, go: next.go, page: next.page } }] : [];
  });
  const groups = paletteGroups([...placeEntries, ...index], query, { ...options, limit: 60 });
  // Before a word is typed the list of places stands in for the shortcuts; a recent pick stays one press away.
  if (!query.trim()) return { groups: groups.filter(g => g.title !== "Shortcuts" && g.title !== "Commands").map(g => g.title === "Recent" ? { ...g, entries: g.entries.slice(0, 3) } : g), more: 0 };
  if (query.trimStart().startsWith(">")) return { groups: groups.map(g => ({ ...g, title: "What the designer can do", entries: g.entries.filter(e => e.target.type !== "place") })), more: 0 };
  const found = groups.flatMap(g => g.entries), note = groups.find(g => g.note)?.note?.replace(" — ", ": ");
  const places = note?.startsWith("Closest") ? [] : found.filter(e => e.target.type === "place").slice(0, 3);
  // What an owner asks for in their own words comes first, and once: a known answer, then a part to add to the page.
  const answers = knownAnswers([...placeEntries, ...index], query), adds = partsToAdd(options.parts || [], query, options.features);
  const answered = new Set(answers.map(e => e.id));
  const seen = new Set<string>();
  const rest = found.filter(e => {
    if (e.target.type === "place" || answered.has(e.id)) return false;
    const same = `${plainName(e.title)}|${shortTrail(e.trail || e.where)}`;
    return !seen.has(same) && Boolean(seen.add(same));
  });
  const main = rest.filter(e => !oneSmallPiece(e)), small = rest.filter(oneSmallPiece);
  const ordered = [...main, ...small], shown = options.all ? ordered : ordered.slice(0, FIRST);
  // Some of what owners look for isn't in the designer at all (a phone number, the policies, a sale price). Say where it is.
  const words = planQuery([], query).words.join(" "), typed = query.trim();
  const outside = (options.elsewhere ? [typed, ...(words && words !== typed.toLowerCase() ? [words] : [])].map(options.elsewhere).find(l => l.length) || [] : [])
    .filter(e => e.named || main.length < 3 || note).slice(0, 2);
  const away: Group = { title: "In the rest of your shop", entries: outside.map(e => ({ id: `admin:${e.place}`, kind: "area", title: e.label, where: e.where, keywords: "", target: { type: "admin", place: e.place } })) };
  const own = normalizeSearchText(typed), ownName = main.some(e => normalizeSearchText(plainName(e.title)).startsWith(own));
  const awayFirst = outside.some(e => e.named) && !ownName;
  // A guess at another word ("location" for "vacation") is only noise beside a sure answer.
  if (awayFirst && note && !answers.length && !places.length && !adds.length) return { groups: [away], more: 0 };
  const out: Group[] = [
    { title: "Most likely", entries: answers },
    { title: "Places", entries: places.filter(e => !answered.has(e.id)) },
    { title: "Add to this page", entries: places.length ? adds.filter(e => e.bias) : adds }, // beside a place, only a part that is really called that
    ...(awayFirst ? [away] : []),
    { title: "Settings and words", entries: shown.filter(e => !oneSmallPiece(e)), note },
    { title: "One small piece only", entries: shown.filter(oneSmallPiece), note: main.length ? undefined : note },
    ...(awayFirst ? [] : [away]),
  ];
  return { groups: out.filter(g => g.entries.length), more: ordered.length - shown.length };
}

/**
 * Find: every place of the designer in one list, and one box that looks through all of it (settings, words, pages,
 * products, parts and actions). Typing ">" lists what the designer can do; the button under the places does the same.
 */
export function StudioSearch({ open, onClose, index, context = [], beforeShop = false, features, parts, elsewhere, start, onPick }: {
  open: boolean; /** Words to open with the first time (the admin's search sent them). */ start?: string; onClose: () => void; index: SearchEntry[]; context?: SearchEntry[]; beforeShop?: boolean; features?: StudioFeatures; parts?: { type: string; label: string }[]; elsewhere?: (words: string) => Elsewhere[]; onPick: (entry: SearchEntry, query: string) => void;
}) {
  const w = useShopWords();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const inputRef = useRef<HTMLInputElement>(null), startRef = useRef(start);
  const listId = useId();
  const [all, setAll] = useState(false);
  const { groups, more } = useMemo(() => findGroups(index, q, { context, recent, all, beforeShop, features, parts, elsewhere }), [index, q, context, recent, all, beforeShop, features, parts, elsewhere]);
  const placeGroups = useMemo(() => placesFor(beforeShop, features), [beforeShop, features]);
  const results = useMemo(() => groups.flatMap(g => g.entries), [groups]);
  useEffect(() => { if (open) { setQ(startRef.current || ""); startRef.current = ""; setAll(false); setActive(0); setRecent(readRecent()); setTimeout(() => inputRef.current?.focus(), 30); } }, [open]);
  useEffect(() => { setActive(0); setAll(false); }, [q]);
  // The first keystroke shouldn't wait for the index to be read: do that once the box has appeared.
  useEffect(() => {
    if (!open || !index.length) return;
    const id = setTimeout(() => warmSearchIndex(index), 60);
    return () => clearTimeout(id);
  }, [open, index]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, listId]);

  const pick = (entry?: SearchEntry) => {
    if (!entry) return;
    // Selection commands only make sense for the current selection, so they aren't remembered.
    if (entry.target.type !== "context" && entry.target.type !== "admin") { const next = pushRecent(recent, entry.id); setRecent(next); writeRecent(next); }
    onClose(); onPick(entry, q);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
    // Enter during IME composition confirms the typed characters; it must not open a result.
    else if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); pick(results[active]); }
  };

  const type = (words: string) => { setQ(words); inputRef.current?.focus(); };
  const empty = !q.trim();
  let n = -1;
  return (
    <Dialog open={open} onClose={onClose} savesItself size="lg" title="Find" mark={null}>
      <div className="studio-find">
        <div className="studio-find-box">
          <Search size={20} aria-hidden />
          <input ref={inputRef} role="combobox" aria-expanded={results.length > 0} aria-controls={listId} aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
            aria-label="Find a setting, text, page, section or action" autoComplete="off" spellCheck={false}
            placeholder="Logo size, sale badge, returns…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown} />
          {q && <button type="button" aria-label="Clear" onClick={() => type("")}><X size={18} aria-hidden /></button>}
        </div>
        <div className="studio-find-scroll">
          <ul id={listId} role="listbox" aria-label="Results" className="studio-find-list">
            {groups.map(g => (
              <Fragment key={g.title}>
                <li role="presentation" className="studio-find-group">{w(g.title)}{g.note && <small>{g.note}</small>}</li>
                {g.entries.map(r => {
                  const i = ++n;
                  return (
                    <li key={`${g.title}:${r.id}`} id={`${listId}-${i}`} role="option" aria-selected={i === active} className="studio-find-row" data-kind={r.kind}
                      data-active={i === active || undefined} onMouseEnter={() => setActive(i)} onClick={() => pick(r)}>
                      <span className="studio-find-main"><strong>{w(plainName(r.title))}</strong>{r.target.type !== "part" && shortTrail(r.trail || r.where) && <small>{w(shortTrail(r.trail || r.where))}</small>}</span>
                      {r.keys ? <kbd className="studio-find-keys">{r.keys}</kbd> : r.target.type === "part" ? <Plus size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                    </li>
                  );
                })}
              </Fragment>
            ))}
          </ul>
          {more > 0 && <button type="button" className="studio-find-chip" onClick={() => setAll(true)}>{`Show ${more} more`}</button>}
          {!empty && !results.length && (
            <div className="studio-find-empty" role="status">
              <p>Nothing here is called “{q.replace(/^\s*>/, "").trim()}”. Try one of these, or clear the box to see every place.</p>
              <div className="studio-find-suggest">{suggestSearches(q).map(s => <button key={s} type="button" className="studio-find-chip" onClick={() => type(s)}>{s}</button>)}</div>
            </div>
          )}
          {empty && <div className="studio-find-places">
            {placeGroups.map(g => <section key={g.id} aria-label={g.title}><h3>{g.title}</h3>
              {g.places.map(x => <button key={x.go} type="button" data-place={x.go} onClick={() => pick(PLACE_ENTRIES.find(e => e.id === `place:${x.go}`))}>{x.title}</button>)}
            </section>)}
          </div>}
          {empty && <button type="button" className="studio-find-chip" onClick={() => type("> ")}>Everything the designer can do</button>}
        </div>
      </div>
    </Dialog>
  );
}
