// "What should this part do?" (designer step 3, 23 December 2026): everything that can go on a page, by what it does for a
// shopper, each one drawn by the shop itself in its own colours, fonts and products (pageCamera.ts). The cards are section
// designs (sectionDesigns.ts); callbacks get a design id, and a plain design's id is its section type. Parts the owner
// saved, blocks shared between pages and AI drafts have their own place in the same list.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { SharedBlock } from "../../features/site/sharedBlocks";
import { IconButton, useFocusTrap } from "../riso/components";
import { placementHint, sharedBlockUsage, type LibraryMeta } from "./sectionLibrary";
import { designGroups, inWantedOrder, kindsFor, sectionDesigns, withAppDesigns, type SectionKind } from "./sectionDesigns";
import { SectionThumb, type ThumbLook } from "./sectionThumbs";
import { layoutName, partName } from "./partNames";
import { partWords } from "./studioAnswers";
import { PagePicture } from "./PagePicture";
import type { Snap } from "./pageCamera";
import { googleFontHref } from "../../features/site/fonts";
import { StudioAiDraft } from "./StudioAiDraft";
import type { Section } from "./studioModel";
import { isSectionDesignAvailable, type StudioFeatures } from "./studioFeatures";

type View = SectionKind | "all" | "saved" | "ai";
/** Draws parts as the shop would (null: that part has no place of its own on a page, such as a pop-up). */
export type DrawParts = (sections: Section[], wanted: () => boolean) => Promise<(Snap | null)[]>;

export type LibraryProps = {
  registry: LibraryMeta[];
  /** Blocks from apps added in Settings › Apps (plan phase 4.5): one card each under Use an app. */
  appBlocks?: { appId: string; appName: string; name: string }[];
  /** Live feature availability so only sections for enabled shop features are offered. */
  features?: StudioFeatures;
  /** The page or section group being added to ("heroPage", "headerSections"…) and where the part will sit, in words. */
  surface: string;
  place: string;
  design: any;
  /** A shop that sells its time: taking bookings comes first. */
  services?: boolean;
  /** The shop's colours, heading font and sample photos, for the drawing a card shows until its picture is ready. */
  look?: ThumbLook;
  draw?: DrawParts;
  /** The part a design adds, exactly as it will arrive (readyPart.ts). */
  ready: (design: string) => Section;
  onPick: (design: string) => void;
  /** Adds the section where it works best (its `bestIn` group or page) instead of here. */
  onPickBestPlace: (design: string) => void;
  onPickPreset: (preset: any) => void;
  /** On a product or shop page: the small pieces that go inside its own part, not above or below it. */
  small?: { text: string; onOpen: () => void };
  onRenamePreset: (preset: any) => void;
  onDeletePreset: (preset: any) => void;
  onRenameShared: (shared: SharedBlock) => void;
  onDeleteShared: (shared: SharedBlock) => void;
  onClose: () => void;
  onAddDraft?: (sections: Section[]) => void;
  /** Find anything › Draft a section with AI: opens on the AI's place. */
  startOnAi?: boolean;
  /** Find anything › Add to this page: opens on the parts with this name. */
  startFind?: string;
};

const defaultsOf = (registry: LibraryMeta[], type: string) => (registry.find(m => m.type === type) as any)?.defaults || {};

/** Parts with nothing to see until they are filled in (a video, a map, code), or that float over the page: drawn instead. */
const DRAWN_ONLY = new Set(["VideoSection", "MapSection", "CustomHTMLSection", "StickyAddToBagSection"]);

/** Pictures for a list of parts, asked for a group at a time and kept while the sheet is open. */
function usePictures(draw: DrawParts | undefined, groups: { key: string; parts: { id: string; section: () => Section }[] }[]) {
  const [pictures, setPictures] = useState<Record<string, Snap | null>>({});
  const asked = useRef(new Set<string>());
  const live = useRef(true);
  const now = useRef(new Set<string>());
  now.current = new Set(groups.map(g => g.key));
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const keys = groups.map(g => `${g.key}:${g.parts.map(x => x.id).join()}`).join("|");
  useEffect(() => {
    if (!draw) return;
    // A moment's wait, so typing in the search asks once.
    const timer = window.setTimeout(() => { for (const group of groups) {
      const parts = group.parts.filter(p => !asked.current.has(p.id));
      if (!parts.length) continue;
      parts.forEach(p => asked.current.add(p.id));
      const wanted = () => live.current && now.current.has(group.key);
      void draw(parts.map(p => p.section()), wanted).then(snaps => {
        if (!live.current) return;
        // Not taken because the owner moved on: asked again when they come back.
        if (!snaps.length) { parts.forEach(p => asked.current.delete(p.id)); return; }
        setPictures(was => ({ ...was, ...Object.fromEntries(parts.map((p, i) => [p.id, snaps[i] ?? null])) }));
      });
    } }, 60);
    return () => window.clearTimeout(timer);
  }, [draw, keys]); // eslint-disable-line react-hooks/exhaustive-deps
  return pictures;
}

export function StudioSectionLibrary(p: LibraryProps) {
  const ref = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, p.onClose);
  // The drawings' headline uses the shop's heading font: load it once into Studio's own page.
  useEffect(() => {
    const font = p.look?.font;
    if (!font || typeof document === "undefined") return;
    const id = `studio-thumb-font-${font.replace(/\W+/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = Object.assign(document.createElement("link"), { id, rel: "stylesheet", href: googleFontHref(font) });
    document.head.appendChild(link);
  }, [p.look?.font]);
  const [q, setQ] = useState(p.startFind || "");
  const designs = useMemo(() => {
    const all = inWantedOrder(withAppDesigns(sectionDesigns(p.registry), p.appBlocks ?? []));
    return p.features ? all.filter(d => isSectionDesignAvailable(p.features!, d)) : all;
  }, [p.registry, p.appBlocks, p.features]);
  const metaOf = useMemo(() => new Map(p.registry.map(m => [m.type, m])), [p.registry]);
  const kinds = kindsFor(p.services).filter(k => designs.some(d => d.kind === k.id));
  const [view, setView] = useState<View>(() => {
    if (p.startOnAi && p.onAddDraft) return "ai";
    if (p.services && kinds.some(k => k.id === "bookings")) return "bookings";
    return kinds[0]?.id || "products";
  });
  useEffect(() => {
    if (view !== "all" && view !== "saved" && view !== "ai" && !kinds.some(k => k.id === view)) {
      setView(kinds[0]?.id || "all");
    }
  }, [kinds, view]);
  const [drafted, setDrafted] = useState<{ sections: Section[]; n: number } | null>(null), draftCount = useRef(0);
  const presets: any[] = p.design.sectionPresets || [];
  const shared: SharedBlock[] = p.design.sharedBlocks || [];
  const everywhere = view === "all" || Boolean(q.trim());
  const groups = useMemo(() => view === "saved" && !q.trim() || view === "ai" && !q.trim() ? [] : designGroups(designs, q, everywhere ? null : view as SectionKind,
    d => `${layoutName(d)} ${metaOf.get(d.type)?.label || ""} ${partName(d.type, "")} ${partWords(d.type)} ${metaOf.get(d.type)?.bestIn?.note || ""}`, p.services), [designs, q, view, everywhere, metaOf, p.services]);
  const foundPresets = presets.filter(x => q.trim() ? String(x.name || "").toLowerCase().includes(q.trim().toLowerCase()) : view === "saved" || view === "all");

  const pictures = usePictures(p.draw, [
    ...(foundPresets.length ? [{ key: `saved:${q}`, parts: foundPresets.map(x => ({ id: `preset:${x.id}`, section: () => x.section as Section })) }] : []),
    ...groups.map(g => ({ key: g.kind as string, parts: g.items.filter(d => !DRAWN_ONLY.has(d.type)).map(d => ({ id: d.id, section: () => p.ready(d.id) })) })),
    ...(view === "ai" && drafted ? [{ key: "ai", parts: drafted.sections.map((section, i) => ({ id: `draft:${drafted.n}:${i}`, section: () => section })) }] : []),
  ]);
  const picture = (id: string, type: string, settings: any) => pictures[id]
    ? <PagePicture snap={pictures[id]} fit="whole" />
    : <SectionThumb type={type} settings={settings} look={p.look} />;
  const go = (next: View) => { setQ(""); setView(next); body.current?.scrollTo?.(0, 0); };
  const tab = (id: View, label: string) => <button key={id} type="button" aria-pressed={!q.trim() && view === id} data-library-view={id} data-autofocus={view === id ? "" : undefined} onClick={() => go(id)}>{label}</button>;

  return (
    <div className="studio-sheet-root">
      <div className="studio-sheet-scrim" aria-hidden="true" onClick={p.onClose} />
      <div ref={ref} className="studio-sheet studio-library" role="dialog" aria-modal="true" aria-labelledby="studio-add-title" tabIndex={-1} data-studio-library>
        <header className="studio-sheet-head">
          <div>
            <h2 id="studio-add-title">What should this part do?</h2>
            <p>Shown in your own colours, ready to fill in. <span data-library-place>{p.place}</span></p>
          </div>
          <label className="studio-library-search">
            <Search size={16} aria-hidden />
            <input data-autofocus={p.startFind ? "" : undefined} value={q} onChange={e => setQ(e.target.value)} placeholder="Find a part" aria-label="Find a part" />
          </label>
          <IconButton label="Close" onClick={p.onClose}><X size={18} aria-hidden /></IconButton>
        </header>
        <nav className="studio-sheet-nav" aria-label="What the part does">
          {kinds.map(k => tab(k.id, k.label))}
          <hr aria-hidden="true" />
          {(presets.length > 0 || shared.length > 0) && tab("saved", "Saved by you")}
          {p.onAddDraft && tab("ai", "Draft with AI")}
          {tab("all", "Everything")}
        </nav>
        <div className="studio-sheet-body" ref={body}>
          {view === "ai" && !q.trim() && p.onAddDraft && <div className="studio-library-ai">
            <StudioAiDraft onPreview={sections => setDrafted(sections ? { sections, n: ++draftCount.current } : null)} onAdd={p.onAddDraft} />
            {drafted && <div className="studio-library-draft" data-library-draft aria-label="The draft, as it would look">
              {drafted.sections.map((s, i) => <div key={`${drafted.n}-${i}`} className="studio-library-shot">{picture(`draft:${drafted.n}:${i}`, s.type, s.settings)}</div>)}
            </div>}
          </div>}
          {p.small && view !== "ai" && <button type="button" className="studio-library-small" data-library-small onClick={p.small.onOpen}>
            <span>{p.small.text}</span><strong>See the small pieces</strong><ChevronRight size={16} aria-hidden="true" />
          </button>}
          {foundPresets.length > 0 && (
            <section className="studio-library-group">
              {everywhere && <h3>Saved by you</h3>}
              <div className="studio-library-grid">
                {foundPresets.map(preset => (
                  <div key={preset.id} className="studio-library-item studio-library-saved">
                    <button type="button" className="studio-library-card" onClick={() => p.onPickPreset(preset)}>
                      <div className="studio-library-shot">{picture(`preset:${preset.id}`, preset.section?.type, preset.section?.settings)}</div>
                      <span className="studio-library-name">{preset.name}</span>
                    </button>
                    <div className="studio-library-actions">
                      <button type="button" className="studio-link-button" aria-label={`Rename ${preset.name}`} onClick={() => p.onRenamePreset(preset)}><Pencil size={13} aria-hidden /> Rename</button>
                      <button type="button" className="studio-link-button" aria-label={`Delete ${preset.name}`} onClick={() => p.onDeletePreset(preset)}><Trash2 size={13} aria-hidden /> Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {groups.map(group => (
            <section key={group.kind} className="studio-library-group" data-library-kind={group.kind} aria-label={group.label}>
              {everywhere && <h3>{group.label}</h3>}
              <div className="studio-library-grid">
                {group.items.map(design => {
                  const meta = metaOf.get(design.type);
                  const hint = meta ? placementHint(meta, p.surface) : null;
                  const plain = design.id === design.type;
                  return (
                    <div key={design.id} className="studio-library-item" data-library-design={design.id} data-library-type={plain ? design.type : undefined}>
                      <button type="button" className="studio-library-card" title={design.description} onClick={() => p.onPick(design.id)}>
                        <div className="studio-library-shot" data-picture={pictures[design.id] ? "real" : undefined}>{picture(design.id, design.type, { ...defaultsOf(p.registry, design.type), ...design.settings })}</div>
                        <span className="studio-library-name">{layoutName(design)}</span>
                        {hint?.elsewhere && <small className="studio-library-hint">{hint.note}</small>}
                      </button>
                      {hint?.elsewhere && <button type="button" className="studio-link-button studio-library-there" onClick={() => p.onPickBestPlace(design.id)}><Plus size={13} aria-hidden /> Add it there instead</button>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {q.trim() && !groups.length && !foundPresets.length && <p className="studio-hint">Nothing matches “{q.trim()}”. Try another word, or open Everything.</p>}

          {shared.length > 0 && view === "saved" && !q.trim() && (
            <section className="studio-library-group studio-library-shared">
              <h3>Shared between pages</h3>
              <p className="studio-hint">The words and pictures of these show everywhere they are placed. Deleting one leaves an ordinary copy in each place.</p>
              {shared.map(item => {
                const uses = sharedBlockUsage(p.design, item.id).length;
                return (
                  <div key={item.id} className="studio-library-row">
                    <p className="studio-library-name">{item.name}<small> · {uses ? `used in ${uses} place${uses === 1 ? "" : "s"}` : "not used"}</small></p>
                    <div className="studio-library-actions">
                      <button type="button" className="studio-link-button" aria-label={`Rename shared block ${item.name}`} onClick={() => p.onRenameShared(item)}><Pencil size={13} aria-hidden /> Rename</button>
                      <button type="button" className="studio-link-button" aria-label={`Delete shared block ${item.name}`} onClick={() => p.onDeleteShared(item)}><Trash2 size={13} aria-hidden /> Delete</button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
