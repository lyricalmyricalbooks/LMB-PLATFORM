// The settings of the product page's built-in parts (option A of the product page designs, 22 December 2026). "Photos and
// buying" opens on its four layouts and its pieces in order; a piece opens its own few settings, and "Add a piece" swaps
// the panel for the pieces that fit beside the photos. You may also like, Reviews and Recently viewed use the same panel.
// Data and rules: productPieces.ts; the settings shown: pieceTabs.ts; the frame around it all: StudioElementInspector.tsx.
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, BookOpen, ChevronDown, ChevronRight, Clock, Eye, EyeOff, GripVertical, ListChecks, Lock, Minus, Plus, Ruler, StickyNote, TextQuote, X } from "lucide-react";
import { useShopWords } from "../shopWords";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import type { CopyField } from "../../features/site/storeCopy";
import { isBuiltIn, updateBlock, type CustomBlockType, type ProductBlock } from "../../features/site/productBlocks";
import { writeDesignValue } from "../../features/site/designModel";
import { partOf } from "../../features/site/pageParts";
import { REGION_DEVICE_LABELS, type RegionDevice } from "../../features/site/storefrontRegions";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { ConnectableField, DynamicSourcesContext } from "./StudioConnect";
import { StudioCopyField } from "./StudioCopyField";
import { StudioElementInspector } from "./StudioElementInspector";
import { BackPill, type MoreGroup } from "./StudioMoreChoices";
import { LinkPicker } from "./StudioPickers";
import type { PickedField } from "./elementCatalog";
import type { StructureItem } from "./pageStructure";
import type { Section } from "./studioModel";
import { pieceCopy, pieceTabs } from "./pieceTabs";
import { samplesOf } from "./settingSamples";
import {
  addPiece, applyPieceAction, detailsApart, findPiece, isSometimes, layoutSettings, pieceList, pieceName, pieceRows, pieceWords,
  PHOTO_LAYOUTS, photoLayout, PHOTOS_PIECE, reorderPieces, sometimesHint, writePieces, type PhotoLayout,
} from "./productPieces";
import { isProductPieceAvailable, type StudioFeatures } from "./studioFeatures";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type PartProps = {
  section: Section; blockId: string | null; design: any; settings?: any;
  features?: StudioFeatures;
  /** The previewed product template ("productPage" or an alternate): pieces are written there. */
  surface: string;
  device: RegionDevice; scope: "all" | "page"; pageLabel: string; onScope: (scope: "all" | "page") => void;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  onPick: (blockId: string | null) => void;
  /** The words the preview shows in this part or piece. */
  readText: (blockId: string | null) => string;
  /** Changes whenever the preview has been read again. */
  readKey: unknown;
  /** Named parts drawn inside this one (a badge, the breadcrumb), each opening its own settings. */
  inside: StructureItem[]; onOpenInside: (item: StructureItem) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  onToggle: () => void;
  onBack: () => void; backLabel: string;
  /** "Add a piece" asked for from the Add window: opens the pieces, then says it has. */
  addAsked?: boolean; onAddSeen?: () => void;
  /** A collection's or a category's page is headed by its own name, so the shop page's title is not the one shown. */
  named?: { says: string; button?: string; open: () => void } | null;
};

const ADDABLE: { type: CustomBlockType | "divider" | "sizeGuide" | "shipBy"; title: string; hint: string; icon: typeof Plus }[] = [
  { type: "text", title: "Short note", hint: "A line or two in a soft box", icon: StickyNote },
  { type: "collapsible", title: "Fold-out note", hint: "Care, returns or anything longer", icon: TextQuote },
  { type: "sizeGuide", title: "Size guide", hint: "Its own tab, on products that have one", icon: Ruler },
  { type: "shipBy", title: "When it ships", hint: "Counts down to your cut-off", icon: Clock },
  { type: "badge", title: "Badge", hint: "New, handmade, staff pick", icon: BadgeCheck },
  { type: "customField", title: "Your own detail", hint: "Material, weight, firing date", icon: ListChecks },
  { type: "lookInside", title: "Look inside", hint: "Sample pages or a closer look", icon: BookOpen },
  { type: "divider", title: "Line", hint: "A thin line between two pieces", icon: Minus },
];
const SWITCHES = { sizeGuide: { key: "showPdpSizeGuide", opens: "details" }, shipBy: { key: "showPdpShipBy", opens: "buy" } } as const;

/** "Gift card · your name", under the title "Gift card details", only needs "Your name". */
function sameStart(words: CopyField[]): CopyField[] {
  const start = words[0]?.label.match(/^[^·]+· /)?.[0];
  if (!start || words.length < 2 || !words.every(f => f.label.startsWith(start))) return words;
  return words.map(f => { const rest = f.label.slice(start.length); return { ...f, label: rest[0].toUpperCase() + rest.slice(1) }; });
}

export function StudioProductPart(p: PartProps) {
  const w = useShopWords();
  const books = w("book") === "book";
  const part = partOf(p.section.type)!;
  const main = Boolean(part.required);
  const look = resolveProductDesign(p.design, p.surface);
  const apart = detailsApart(look);
  const list = pieceList(p.design, p.surface);
  const photos = main && p.blockId === PHOTOS_PIECE;
  const piece = main && !photos ? findPiece(list, p.blockId) : undefined;
  const id = !main ? part.type : photos ? PHOTOS_PIECE : piece ? piece.type : "main";
  const name = photos || piece ? pieceName(piece?.type || PHOTOS_PIECE, books) : part.label;
  const own = Array.isArray(p.design?.[p.surface]?.productInfoBlocks);

  const [adding, setAdding] = useState(false);
  useEffect(() => setAdding(false), [p.section.id, p.blockId]);
  useEffect(() => { if (p.addAsked) { setAdding(true); p.onAddSeen?.(); } }, [p.addAsked]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = (next: ProductBlock[] | undefined, label: string, coalesce?: string) => p.change(d => writePieces(d, p.surface, next), { label, coalesce });
  const { tabs, first } = useMemo(() => pieceTabs(id, p.device, p.design), [id, p.device, p.design]);

  // Words come from the page as it is drawn. Once listed they stay while this piece is open, so retyping one never makes
  // its own box go away.
  const seenWords = useRef<{ of: string; fields: CopyField[] }>({ of: "", fields: [] });
  const of = `${p.section.id}|${p.blockId || ""}`;
  const words = useMemo(() => {
    if (id === "main") return [];
    const kept = seenWords.current.of === of ? seenWords.current.fields : [];
    const now = pieceCopy(id, p.design, p.readText(p.blockId)).filter(f => !kept.some(k => k.key === f.key));
    seenWords.current = { of, fields: [...kept, ...now] };
    return seenWords.current.fields;
  }, [of, id, p.readKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Basics never opens empty: a piece that is all words shows them there, however many it has.
  const fewWords = words.length > 0 && (words.length <= 3 || !first.length && !(piece && !isBuiltIn(piece.type)));

  const pickLayout = (layout: PhotoLayout) => p.change(d => Object.entries(layoutSettings(resolveProductDesign(d, p.surface), layout))
    .reduce((next, [key, value]) => writeDesignValue(next, key, value, p.surface === "productPage" ? "all" : { surface: p.surface }), d),
    { label: `Layout: ${PHOTO_LAYOUTS.find(l => l.id === layout)!.label}` });

  const add = (type: typeof ADDABLE[number]["type"]) => {
    setAdding(false);
    if (type === "sizeGuide" || type === "shipBy") {
      const { key, opens } = SWITCHES[type];
      if (look[key] !== true && !(type === "sizeGuide" && look[key] !== false)) p.change(d => writeDesignValue(d, key, true, "all"), { label: `Add ${type === "shipBy" ? "When it ships" : "Size guide"}` });
      p.onNotice(type === "shipBy" ? "When it ships now shows by Add to bag, on products in stock." : w("The size guide shows as a tab on books that have one. Write it in the product's own Product details."));
      p.onPick(opens);
      return;
    }
    const made = addPiece(list, type);
    write(made.list, `Add ${pieceName(type, books)}`);
    p.onPick(type === "divider" ? null : made.id);
  };

  if (main && adding) return <aside className="studio-inspector studio-element-inspector" aria-label="Add a piece" data-studio-add-piece>
    <div className="studio-inspector-top"><BackPill label={part.label} onClick={() => setAdding(false)} /></div>
    <header className="studio-inspector-head"><h2>Add a piece</h2></header>
    <div className="studio-inspector-body">
      <p className="studio-hint studio-piece-intro">Only pieces that fit beside the photos.</p>
      <div className="studio-piece-choices">
        {ADDABLE.map(a => <button key={a.type} type="button" className="studio-piece-choice" data-add-piece={a.type} onClick={() => add(a.type)}>
          <span className="studio-piece-icon"><a.icon size={18} aria-hidden="true" /></span>
          <span><strong>{a.title}</strong><small>{a.hint}</small></span>
        </button>)}
      </div>
    </div>
  </aside>;

  const hidden = piece ? Boolean(piece.hidden) : !main && p.section.visible === false;
  const showAgain = () => piece ? write(applyPieceAction(list, piece.id, "hide", apart), `Show ${name}`) : p.onToggle();
  const lead = <>
    {piece && !isBuiltIn(piece.type) && <p className="studio-hint studio-piece-intro">{p.surface === "productPage" ? "Shows on every product." : "Shows on every product that uses this page."}</p>}
    {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={showAgain}>Show it</button></div>}
    {id === "main" && <MainLead look={look} list={list} apart={apart} books={books} features={p.features} onLayout={pickLayout} onPick={p.onPick} onAdd={() => setAdding(true)} write={write}
      onReset={own ? () => { write(undefined, "Back to the standard order"); p.onNotice(p.surface === "productPage" ? "The pieces are back in the standard order." : "This page follows the main product page's pieces again.", true); } : undefined}
      resetLabel={p.surface === "productPage" ? "Back to the standard order" : "Use the main product page's pieces"} />}
    {piece && !isBuiltIn(piece.type) && <PieceFields piece={piece} name={name} edit={(patch, key) => write(updateBlock(list, piece.id, patch), `Edit ${name}`, `pdp-${piece.id}-${key}`)} />}
    {piece && isSometimes(piece.type) && !samplesOf(piece.type, null) && <p className="studio-hint">{sometimesHint(piece.type)}.</p>}
    {fewWords && <div className="studio-element-first" data-element-group="words">{sameStart(words).map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}</div>}
    {first.map(x => p.renderField(x))}
  </>;

  // An added piece's own fields already are its words, so it has no smaller parts to list.
  const moreGroups: MoreGroup[] = p.inside.length && !(piece && !isBuiltIn(piece.type)) ? [{
    id: "inside", title: "Smaller parts", hint: "Words, labels and buttons",
    render: () => <div className="studio-piece-inside">{p.inside.map(item => <button key={item.key} type="button" className="studio-piece-link" onClick={() => p.onOpenInside(item)}>
      <span>{w(item.label)}</span><ChevronRight size={16} aria-hidden="true" /></button>)}</div>,
  }] : [];

  return <StudioElementInspector element={{ key: `${p.section.id}|${id}|${p.blockId || ""}`, label: w(name), target: "copy:Product page" }} path={[]}
    tabs={fewWords ? tabs : { ...tabs, words }} design={p.design} settings={p.settings}
    deviceLabel={REGION_DEVICE_LABELS[p.device]} scope={p.scope} pageLabel={p.pageLabel} onScope={p.onScope}
    renderField={p.renderField} onCopy={p.onCopy} onOpenTheme={() => {}} onOpenText={() => {}} onOpenTarget={() => {}}
    onBack={photos || piece ? () => p.onPick(null) : p.onBack} backLabel={photos || piece ? part.label : p.backLabel} inside={photos || Boolean(piece)}
    lead={lead} moreGroups={moreGroups} />;
}

function MainLead({ look, list, apart, books, features, onLayout, onPick, onAdd, write, onReset, resetLabel }: {
  look: any; list: ProductBlock[]; apart: boolean; books: boolean; features?: StudioFeatures; onLayout: (l: PhotoLayout) => void; onPick: (id: string) => void; onAdd: () => void;
  write: (next: ProductBlock[] | undefined, label: string) => void; onReset?: () => void; resetLabel: string;
}) {
  const w = useShopWords();
  const layout = photoLayout(look);
  const rows = pieceRows(list, apart);
  const details = apart ? list.find(b => b.type === "details") : undefined;
  const sometimes = list.filter(b => isSometimes(b.type) && (!features || isProductPieceAvailable(features, b.type)));
  const label = (b: ProductBlock) => w(pieceName(b.type, books));
  const eye = (b: ProductBlock) => <IconButton label={`${b.hidden ? "Show" : "Hide"} ${label(b)}`} onClick={() => write(applyPieceAction(list, b.id, "hide", apart), `${b.hidden ? "Show" : "Hide"} ${label(b)}`)}>
    {b.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>;
  const open = (id: string, title: string, note?: string) => <button type="button" className="studio-tree-label" onClick={() => onPick(id)}><strong>{title}</strong>{note && <small>{note}</small>}</button>;
  return <>
    <h3 className="studio-part-sub" id="studio-part-layout">Layout</h3>
    <div className="studio-layout-tiles" role="group" aria-labelledby="studio-part-layout">
      {PHOTO_LAYOUTS.map(l => <button key={l.id} type="button" className="studio-layout-tile" data-layout={l.id} aria-pressed={layout === l.id} onClick={() => { if (layout !== l.id) onLayout(l.id); }}>
        <span className="studio-layout-art" aria-hidden="true"><i /><i />{l.id === "column" && <i />}</span>{l.label}
      </button>)}
    </div>
    {layout === null && <p className="studio-hint">Your website has its own layout here, with the words first. Pick one of these to change it.</p>}
    <div className="studio-piece-row" data-piece-row={PHOTOS_PIECE}><div className="studio-tree-row"><span className="studio-grip" title="The layout places the photos"><Lock size={13} aria-hidden="true" /></span>{open(PHOTOS_PIECE, "Photos")}<ChevronRight className="studio-row-go" size={16} aria-hidden="true" /></div></div>
    <h3 className="studio-part-sub">Pieces, in order</h3>
    <div className="studio-pieces" data-studio-pieces>
      <SortableList items={rows} getId={b => b.id} onReorder={next => write(reorderPieces(list, next.map(b => b.id)), "Move a piece")}>
        {rows.map(b => <SortableRow key={b.id} id={b.id} className="studio-piece-row">
          {({ handleProps }) => b.type === "divider"
            ? <div className="studio-tree-row studio-piece-line" data-piece-row="divider">
                <button {...handleProps} type="button" className="studio-grip" aria-label="Move this line" title="Drag to move this line"><GripVertical size={15} /></button>
                <span aria-hidden="true" />
                <IconButton label="Remove this line" onClick={() => write(applyPieceAction(list, b.id, "delete", apart), "Remove a line")}><X size={14} /></IconButton>
              </div>
            : <div className="studio-tree-row" data-piece-row={b.type} data-hidden={b.hidden || undefined}>
                <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${label(b)}`} title="Drag to move this piece">{b.type === "buy" ? <Lock size={13} /> : <GripVertical size={15} />}</button>
                {open(b.id, label(b), b.hidden ? "Hidden" : pieceWords(b) || undefined)}
                {b.type !== "buy" && b.type !== "heading" && eye(b)}
                <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
              </div>}
        </SortableRow>)}
      </SortableList>
      {details && <div className="studio-piece-row"><div className="studio-tree-row" data-piece-row="details">
        <span className="studio-grip" title="Always below the other pieces in this layout"><Lock size={13} aria-hidden="true" /></span>
        {open(details.id, label(details))}<ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </div></div>}
    </div>
    <button type="button" className="studio-piece-add" onClick={onAdd}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    {sometimes.length > 0 && <details className="studio-piece-sometimes">
      <summary><span>Only on some products</span><ChevronDown size={16} aria-hidden="true" /></summary>
      {sometimes.map(b => <div key={b.id} className="studio-tree-row" data-piece-row={b.type} data-hidden={b.hidden || undefined}>
        {open(b.id, label(b), sometimesHint(b.type))}{eye(b)}<ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </div>)}
    </details>}
    {onReset && <button type="button" className="studio-text-button" onClick={onReset}>{resetLabel}</button>}
  </>;
}

/** An added piece's own words and choices. */
export function PieceFields({ piece, name, edit }: { piece: { type: string; settings?: Record<string, any> }; name: string; edit: (patch: Record<string, any>, key: string) => void }) {
  const ctx = useContext(DynamicSourcesContext);
  const w = useShopWords();
  const s = piece.settings || {};
  const field = (key: string, label: string, long = false) => <div className="studio-field" key={key}>
    <ConnectableField fieldKind={long ? "textarea" : "text"} label={label} value={s[key]} onChange={v => edit({ [key]: v }, key)}>
      <label className="studio-scheme-field">{label}
        {long ? <textarea rows={3} value={typeof s[key] === "string" ? s[key] : ""} onChange={e => edit({ [key]: e.target.value }, key)} />
          : <input value={typeof s[key] === "string" ? s[key] : ""} onChange={e => edit({ [key]: e.target.value }, key)} />}
      </label>
    </ConnectableField>
  </div>;
  const toggle = (key: string, label: string) => <SectionFieldEditor field={{ key, label, kind: "toggle" }} value={s[key] === true} onChange={v => edit({ [key]: v }, key)} />;
  const connected = Object.values(s).some(v => v && typeof v === "object");
  return <div className="studio-piece-fields">
    {piece.type === "text" && <>{field("bold", "Bold words")}{field("text", "Words", true)}
      {toggle("box", "Soft box behind it")}</>}
    {piece.type === "collapsible" && <>{field("heading", "Heading")}{field("body", "Words", true)}</>}
    {piece.type === "badge" && <>{field("label", "Words")}
      <label className="studio-scheme-field">Colour
        <select value={s.tone || "accent"} onChange={e => edit({ tone: e.target.value }, "tone")}>
          <option value="accent">Your accent colour</option><option value="success">Green</option><option value="warning">Amber</option><option value="danger">Red</option>
        </select></label></>}
    {piece.type === "lookInside" && <>{field("label", "Words")}<LinkPicker label="Where it goes" value={s.link || ""} onChange={v => edit({ link: v }, "link")} />
      {!s.link && <p className="studio-hint">It shows on your website once it has somewhere to go.</p>}</>}
    {piece.type === "customField" && <>
      <label className="studio-scheme-field">Detail
        <select value={s.fieldKey || ""} onChange={e => edit({ fieldKey: e.target.value }, "fieldKey")}>
          <option value="">Choose a detail…</option>
          {(ctx?.fields || []).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select></label>
      {!(ctx?.fields || []).length && <p className="studio-hint">{w("Add details first in Books › edit › More details › Book fields.")}</p>}
      {field("label", "Words before it (optional)")}</>}
    {connected && piece.type !== "customField" && toggle("hideWhenEmpty", `Leave ${name.toLowerCase()} out when the detail is empty`)}
  </div>;
}
