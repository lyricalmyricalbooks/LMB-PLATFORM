// The settings of the shop page's "Products" part (option A of the shop page designs, 22 December 2026): four layouts, how
// many sit in a row, and the pieces in order. A piece opens its own few settings; "Add a piece" swaps the panel for the
// few that fit among the products. Data and rules: shopPagePieces.ts; the settings shown: pieceTabs.ts.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Eye, EyeOff, Hash, GripVertical, Lock, Minus, PackageCheck, Plus, Route, StickyNote, TextQuote, X } from "lucide-react";
import { useShopWords } from "../shopWords";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import type { CopyField } from "../../features/site/storeCopy";
import { writeDesignValue } from "../../features/site/designModel";
import { shopFilterBarInStock, showShopFilterBar } from "../../features/site/shopFilterBar";
import { isBuiltInShopPiece, type AddedShopPiece, type ShopPiece } from "../../features/site/shopPieces";
import { REGION_DEVICE_LABELS } from "../../features/site/storefrontRegions";
import { StudioCopyField } from "./StudioCopyField";
import { StudioElementInspector } from "./StudioElementInspector";
import { BackPill, type MoreGroup } from "./StudioMoreChoices";
import { pieceCopy, pieceTabs } from "./pieceTabs";
import { pieceWords } from "./productPieces";
import { PieceFields, type PartProps } from "./StudioProductPart";
import {
  addShopPiece, applyShopPieceAction, PHOTO_SHAPES, photoShape, PRICE_PLACES, pricePlace, productsInRow, reorderShopPieces, SHOP_LAYOUTS, shopLayout,
  shopLook, shopPieceHidden, shopPieceList, shopPieceName, shopSettingsId, toggleShopPiece, updateShopPiece, writeShopPieces,
} from "./shopPagePieces";

type Addable = AddedShopPiece | "count" | "path" | "inStock";
const ADDABLE: { type: Addable; title: string; hint: string; icon: typeof Plus }[] = [
  { type: "text", title: "Short note", hint: "A line or two in a soft box", icon: StickyNote },
  { type: "collapsible", title: "Fold-out note", hint: "Delivery, sizes or anything longer", icon: TextQuote },
  { type: "count", title: "Number of products", hint: "Beside the page title", icon: Hash },
  { type: "path", title: "Path above a category", hint: "Home / Kitchen / Bowls", icon: Route },
  { type: "inStock", title: "In stock button", hint: "Hides what is sold out", icon: PackageCheck },
  { type: "divider", title: "Line", hint: "A thin line between two pieces", icon: Minus },
];

/** The shop page's own title and line: a collection or a category shows its name and words instead. */
const SHOP_PAGE_ONLY = new Set(["catalogHeading", "catalogIntro"]);

export function StudioShopPart(p: PartProps) {
  const w = useShopWords();
  const look = shopLook(p.design);
  const list = shopPieceList(p.design);
  const piece = p.blockId ? list.find(x => x.id === p.blockId) : undefined;
  const id = piece ? shopSettingsId(piece.type) : "shopMain";
  const name = piece ? shopPieceName(piece.type) : "Products";
  const named = piece?.type === "title" ? p.named : null;
  const own = Array.isArray(p.design?.storefront?.shopPieces);

  const [adding, setAdding] = useState(false);
  useEffect(() => setAdding(false), [p.section.id, p.blockId]);
  useEffect(() => { if (p.addAsked) { setAdding(true); p.onAddSeen?.(); } }, [p.addAsked]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = (next: ShopPiece[] | undefined, label: string, coalesce?: string) => { if (next !== list) p.change(d => writeShopPieces(d, next), { label, coalesce }); };
  const set = (settings: Record<string, any>, label: string) => p.change(d => Object.entries(settings).reduce((next, [key, value]) => writeDesignValue(next, key, value, "all"), d), { label });
  const { tabs, first } = useMemo(() => pieceTabs(id, p.device, p.design), [id, p.device, p.design]);

  // Words come from the page as it is drawn, and stay listed while this piece is open (StudioProductPart.tsx).
  const seenWords = useRef<{ of: string; fields: CopyField[] }>({ of: "", fields: [] });
  const of = `${p.section.id}|${p.blockId || ""}`;
  const words = useMemo(() => {
    if (id === "shopMain") return [];
    const kept = seenWords.current.of === of ? seenWords.current.fields : [];
    const now = pieceCopy(id, p.design, p.readText(p.blockId)).filter(f => !kept.some(k => k.key === f.key));
    seenWords.current = { of, fields: [...kept, ...now] };
    return seenWords.current.fields;
  }, [of, id, p.readKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const switches = {
    count: { on: look.showCatalogCount === true, set: { showCatalogCount: true }, opens: "title", notice: "The number of products now shows beside the page title." },
    path: { on: look.showCollectionBreadcrumbs === true, set: { showCollectionBreadcrumbs: true }, opens: "title", notice: "The path now shows above the name on every category page." },
    inStock: { on: showShopFilterBar(look) && shopFilterBarInStock(look), set: { showShopFilterBar: true, shopFilterBarInStock: true }, opens: "categories", notice: "The In stock button now shows with the buttons beside the page title." },
  } as const;
  const add = (type: Addable) => {
    setAdding(false);
    if (type === "count" || type === "path" || type === "inStock") {
      const s = switches[type];
      if (!s.on) set(s.set, `Add ${ADDABLE.find(a => a.type === type)!.title}`);
      p.onNotice(s.notice);
      p.onPick(s.opens);
      return;
    }
    const made = addShopPiece(list, type);
    if (!made.id) { p.onNotice("That is as many pieces as this page can hold. Remove one first."); return; }
    write(made.list, `Add ${shopPieceName(type)}`);
    p.onPick(type === "divider" ? null : made.id);
  };

  if (!piece && adding) return <aside className="studio-inspector studio-element-inspector" aria-label="Add a piece" data-studio-add-piece>
    <div className="studio-inspector-top"><BackPill label="Products" onClick={() => setAdding(false)} /></div>
    <header className="studio-inspector-head"><h2>Add a piece</h2></header>
    <div className="studio-inspector-body">
      <p className="studio-hint studio-piece-intro">Only pieces that fit with your products. For anything bigger, add a section above or below.</p>
      <div className="studio-piece-choices">
        {ADDABLE.filter(a => !(a.type in switches) || !switches[a.type as keyof typeof switches].on).map(a => <button key={a.type} type="button" className="studio-piece-choice" data-add-piece={a.type} onClick={() => add(a.type)}>
          <span className="studio-piece-icon"><a.icon size={18} aria-hidden="true" /></span>
          <span><strong>{a.title}</strong><small>{a.hint}</small></span>
        </button>)}
      </div>
    </div>
  </aside>;

  const hidden = piece ? shopPieceHidden(look, piece) : false;
  const pills = <T extends string | number>(label: string, options: { id: T; label: string }[], value: T | null, onPick: (id: T) => void, group: string) => <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;

  // Under the page's layout and under the cards: someone who wants bigger photos clicks a photo first.
  const inRow = productsInRow(look);
  const perRow = shopLayout(look) !== "list" && <>
    {pills("Products in a row", (inRow > 5 ? [2, 3, 4, 5, 6] : [2, 3, 4, 5]).map(n => ({ id: n, label: String(n) })), inRow, n => set({ productColumnsDesktop: n }, `Products in a row: ${n}`), "row")}
    <p className="studio-hint">Fewer in a row makes the photos bigger.</p>
  </>;
  const lead = <>
    {piece && hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => toggleShopPiece(d, piece.id), { label: `Show ${name}` })}>Show it</button></div>}
    {!piece && <MainLead {...{ look, list, p, write, set, perRow }} onAdd={() => setAdding(true)}
      onReset={own ? () => { write(undefined, "Back to the standard order"); p.onNotice("The pieces are back in the standard order.", true); } : undefined} />}
    {piece?.type === "cards" && <>
      <p className="studio-hint studio-piece-intro">Changes every card on this page.</p>
      {perRow || <div className="studio-note-row"><span>Photos stay small in a list.</span>
        <button type="button" className="studio-text-button" onClick={() => set({ shopPageLayout: undefined }, "Layout: Grid")}>Show a grid</button></div>}
      {pills("Photo shape", PHOTO_SHAPES, photoShape(look), shape => set(PHOTO_SHAPES.find(s => s.id === shape)!.settings, `Photo shape: ${PHOTO_SHAPES.find(s => s.id === shape)!.label}`), "shape")}
      {pills("Name and price", PRICE_PLACES, pricePlace(look), place => set({ cardPriceLayout: place }, `Name and price: ${PRICE_PLACES.find(x => x.id === place)!.label}`), "price")}
    </>}
    {piece && !isBuiltInShopPiece(piece.type) && piece.type !== "divider" && <PieceFields piece={piece} name={name} edit={(patch, key) => write(updateShopPiece(list, piece.id, patch), `Edit ${name}`, `shop-${piece.id}-${key}`)} />}
    {piece?.type === "more" && words.map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}
    {named && <div className="studio-kept-in" data-kept-in="page-name"><p>{named.says}</p>
      {named.button && <button type="button" className="studio-settings-link" onClick={named.open}>{named.button}</button>}</div>}
    {first.filter(x => !named || !SHOP_PAGE_ONLY.has(x.field.key)).map(x => p.renderField(x))}
  </>;

  const moreGroups: MoreGroup[] = p.inside.length && !(piece && !isBuiltInShopPiece(piece.type)) ? [{
    id: "inside", title: "Smaller parts", hint: "Words, labels and buttons",
    render: () => <div className="studio-piece-inside">{p.inside.map(item => <button key={item.key} type="button" className="studio-piece-link" onClick={() => p.onOpenInside(item)}>
      <span>{w(item.label)}</span><ChevronRight size={16} aria-hidden="true" /></button>)}</div>,
  }] : [];

  return <StudioElementInspector element={{ key: `${p.section.id}|${id}|${p.blockId || ""}`, label: name, target: "copy:Catalog & empty states" }} path={[]}
    tabs={{ ...tabs, words: piece?.type === "more" ? [] : words }} design={p.design} settings={p.settings}
    deviceLabel={REGION_DEVICE_LABELS[p.device]} scope={p.scope} pageLabel={p.pageLabel} onScope={p.onScope}
    renderField={p.renderField} onCopy={p.onCopy} onOpenTheme={() => {}} onOpenText={() => {}} onOpenTarget={() => {}}
    onBack={piece ? () => p.onPick(null) : p.onBack} backLabel={piece ? "Products" : p.backLabel} inside={Boolean(piece)}
    lead={lead} moreGroups={moreGroups} />;
}

function MainLead({ look, list, p, write, set, perRow, onAdd, onReset }: {
  look: any; perRow: React.ReactNode; list: ShopPiece[]; p: PartProps; onAdd: () => void; onReset?: () => void;
  write: (next: ShopPiece[], label: string) => void; set: (settings: Record<string, any>, label: string) => void;
}) {
  const layout = shopLayout(look);
  return <>
    <h3 className="studio-part-sub" id="studio-shop-layout">Layout</h3>
    <div className="studio-layout-tiles" role="group" aria-labelledby="studio-shop-layout">
      {SHOP_LAYOUTS.map(l => <button key={l.art} type="button" className="studio-layout-tile" data-shop-layout-choice={l.art} aria-pressed={layout === l.id}
        onClick={() => { if (layout !== l.id) set({ shopPageLayout: l.id || undefined }, `Layout: ${l.label}`); }}>
        <span className="studio-shop-art" data-art={l.art} aria-hidden="true"><i /><i /><i /></span>{l.label}
      </button>)}
    </div>
    {perRow}
    <h3 className="studio-part-sub">Pieces, in order</h3>
    <div className="studio-pieces" data-studio-pieces>
      <SortableList items={list} getId={b => b.id} onReorder={next => write(reorderShopPieces(list, next.map(b => b.id)), "Move a piece")}>
        {list.map(b => <SortableRow key={b.id} id={b.id} className="studio-piece-row">
          {({ handleProps }) => {
            const label = shopPieceName(b.type), hidden = shopPieceHidden(look, b);
            if (b.type === "divider") return <div className="studio-tree-row studio-piece-line" data-piece-row="divider">
              <button {...handleProps} type="button" className="studio-grip" aria-label="Move this line" title="Drag to move this line"><GripVertical size={15} /></button>
              <span aria-hidden="true" />
              <IconButton label="Remove this line" onClick={() => p.change(d => applyShopPieceAction(d, b.id, "delete"), { label: "Remove a line" })}><X size={14} /></IconButton>
            </div>;
            const fixed = b.type === "filter" || b.type === "cards" || b.type === "more";
            return <div className="studio-tree-row" data-piece-row={b.type} data-hidden={hidden || undefined}>
              {fixed ? <span className="studio-grip" title="Always with the products"><Lock size={13} aria-hidden="true" /></span>
                : <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${label}`} title="Drag to move this piece"><GripVertical size={15} /></button>}
              <button type="button" className="studio-tree-label" onClick={() => p.onPick(b.id)}><strong>{label}</strong>{(hidden || !isBuiltInShopPiece(b.type)) && <small>{hidden ? "Hidden" : pieceWords(b as any)}</small>}</button>
              {b.type !== "cards" && <IconButton label={`${hidden ? "Show" : "Hide"} ${label}`} onClick={() => p.change(d => toggleShopPiece(d, b.id), { label: `${hidden ? "Show" : "Hide"} ${label}` })}>{hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>}
              <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
            </div>;
          }}
        </SortableRow>)}
      </SortableList>
    </div>
    <button type="button" className="studio-piece-add" onClick={onAdd}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    {onReset && <button type="button" className="studio-text-button" onClick={onReset}>Back to the standard order</button>}
  </>;
}
