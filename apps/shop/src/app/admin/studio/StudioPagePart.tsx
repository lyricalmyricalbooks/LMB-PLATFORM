// The everyday choices of a built-in page (account, order tracking, wishlist, bookings, checkout…) and of the bag, at the
// top of their panel: layouts as pictures, the look, and colours of their own. Every setting they had stays under More
// choices (StudioElementInspector.tsx). What each page offers: pagePart.ts.
import { ChevronRight, Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";
import { useShopWords } from "../shopWords";
import { IconButton } from "../riso/components";
import { ColourChoice } from "./StudioPartChoices";
import type { MoreGroup } from "./StudioMoreChoices";
import {
  BAG_PLACES, placeColours, firstPhoto, lookEverywhere, PAGE_LOOKS, pageDesign, pageLayoutNow, pageLookNow, pageSwitches, siteLook, writePlaceColours, writePage, type PagePartSpec,
} from "./pagePart";
import { writeDesignValue } from "../../features/site/designModel";
import type { OwnColours } from "../../features/site/colorSchemes";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;

function Tiles({ title, options, value, onPick, onAny, art }: { title: string; options: readonly { id: string; label: string; art?: string }[]; value: string; onPick: (id: string) => void; /** Any click, also on the one already picked. */ onAny?: () => void; art: (id: string) => ReactNode }) {
  return <section className="studio-choice">
    <h3>{title}</h3>
    <div className="studio-layout-tiles" role="group" aria-label={title} data-three={options.length === 3 || undefined}>
      {options.map(o => <button key={o.id} type="button" className="studio-layout-tile" data-page-choice={o.id || "plain"} aria-pressed={value === o.id} onClick={() => { onAny?.(); if (value !== o.id) onPick(o.id); }}>
        {art(o.art || o.id)}{o.label}
      </button>)}
    </div>
  </section>;
}
const pageArt = (id: string) => <span className="studio-page-art" data-art={id || "plain"} aria-hidden="true"><b /><b /><b /><i /></span>;

function Pills({ title, options, value, onPick, children }: { title: string; options: readonly { id: string; label: string }[]; value: string; onPick: (id: string) => void; children?: ReactNode }) {
  return <section className="studio-choice">
    <h3>{title}</h3>
    <div className="studio-segments" role="group" aria-label={title}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-page-look={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
    {children}
  </section>;
}

export function PageLead({ spec, surface, design, schemes, books, change, onNotice, onPhoto, onReveal, onShows, onWrite, onSaveColours }: {
  spec: PagePartSpec; surface: string; design: any; schemes: any[]; books: any[]; change: Change;
  onNotice: (text: string) => void; onPhoto: () => void; /** Shows the photo in the preview. */ onReveal: () => void; /** The blog: shows its list, or a post. */ onShows: (side: "list" | "post") => void; /** The page's words, under Pages. */ onWrite: () => void; onSaveColours: (colours: OwnColours) => void;
}) {
  const own = design?.[surface] || {}, look = pageDesign(design, surface);
  const layout = pageLayoutNow(look, spec), pageLook = pageLookNow(own, design), shopLook = siteLook(design);
  const set = (patch: Record<string, any>, meta: { label: string; coalesce?: string }) => change(d => writePage(d, surface, patch), meta);
  const pickLayout = (id: string) => {
    const next = spec.layouts!.find(l => l.id === id)!;
    const needs = Boolean(next.set.pagePhotoPlace) && !own.pagePhotoUrl, found = needs ? firstPhoto(design, books) : "";
    set({ ...next.set, ...(found ? { pagePhotoUrl: found } : {}) }, { label: `Layout: ${next.label}` });
    if (needs && !found) onPhoto(); else if (id === "top") onReveal();
  };
  const hasPhoto = Boolean(own.pagePhotoPlace && own.pagePhotoUrl);
  return <>
    {spec.layouts && <Tiles title="Layout" options={spec.layouts} value={layout} onPick={pickLayout} art={pageArt} />}
    {hasPhoto && <div className="studio-page-photo">
      <img src={own.pagePhotoUrl} alt="" />
      <div><button type="button" className="studio-text-button" data-page-photo onClick={onPhoto}>Change photo</button>
        {(own.pagePhotoPlace === "left" || own.pagePhotoPlace === "right") && <button type="button" className="studio-text-button" data-photo-inside aria-pressed={own.pagePhotoInside === true}
          onClick={() => set({ pagePhotoInside: own.pagePhotoInside === true ? undefined : true }, { label: "Photo inside the margins" })}>{own.pagePhotoInside === true ? "Let the photo reach the edge" : "Keep it inside the margins"}</button>}
        {spec.photoNote && <p className="studio-hint">{spec.photoNote}</p>}</div>
    </div>}
    {spec.choices?.map(c => <Tiles key={c.key} title={c.title} options={c.options} value={look[c.key] || c.fallback} art={pageArt} onAny={c.shows && (() => onShows(c.shows!))}
      onPick={id => set({ [c.key]: id || undefined }, { label: `${c.title}: ${c.options.find(o => o.id === id)!.label}` })} />)}
    {spec.own && <section className="studio-choice"><button type="button" className="studio-more-toggle" data-write-page onClick={onWrite}><span>Write this page</span><ChevronRight size={16} aria-hidden="true" /></button></section>}
    {spec.look && <Pills title="Look" options={PAGE_LOOKS} value={pageLook} onPick={id => set({ pageLook: id === shopLook ? undefined : id }, { label: `Look: ${PAGE_LOOKS.find(l => l.id === id)!.label}` })}>
      {pageLook !== shopLook && <button type="button" className="studio-text-button" data-look-everywhere onClick={() => {
        change(d => lookEverywhere(d, pageLook), { label: "The same look on every page like this" });
        onNotice("Sign-in, orders, wishlist, checkout, search and pop-ups now share this look.");
      }}>Use on every page like this</button>}
    </Pills>}
    <ColourChoice id={surface} settings={{ colorSchemeId: own.pageSchemeId, ownColours: own.pageOwnColours }} schemes={schemes} design={design} onSave={onSaveColours}
      onPatch={(patch, meta) => set({ ...("colorSchemeId" in patch ? { pageSchemeId: patch.colorSchemeId } : {}), ...("ownColours" in patch ? { pageOwnColours: patch.ownColours } : {}) }, meta || { label: "Colours of this page" })} />
  </>;
}

/** "What it shows": the parts of the page that can be hidden, under More choices. */
export function pageShowsGroup({ spec, onPage, visible, onToggle, available }: { spec: PagePartSpec; onPage: Set<string>; visible: (id: string) => boolean; onToggle: (id: string, on: boolean) => void; available?: (id: string) => boolean }): MoreGroup[] {
  const rows = pageSwitches(spec, onPage, visible, available);
  return rows.length ? [{ id: "shows", title: "What it shows", hint: "Hide what you don't need", render: () => <PageShows rows={rows} onToggle={onToggle} /> }] : [];
}
function PageShows({ rows, onToggle }: { rows: { id: string; label: string; on: boolean }[]; onToggle: (id: string, on: boolean) => void }) {
  const w = useShopWords();
  return <div className="studio-page-shows">{rows.map(r => <div key={r.id} data-hidden={!r.on || undefined}><span>{w(r.label)}</span>
    <IconButton label={`${r.on ? "Hide" : "Show"} ${w(r.label)}`} onClick={() => onToggle(r.id, !r.on)}>{r.on ? <Eye size={15} /> : <EyeOff size={15} />}</IconButton></div>)}</div>;
}

/** The bag's looks (`cartDrawerDesign`); "lines" is the plain one. */
const BAG_LOOKS = [{ id: "lines", label: "Lines" }, { id: "soft", label: "Soft" }, { id: "band", label: "Colour bands" }, { id: "rows", label: "Big list" }, { id: "line", label: "On a line" }, { id: "halves", label: "Two halves" }, { id: "card", label: "Small card" }, { id: "table", label: "Order table" }, { id: "tall", label: "Tall pictures" }, { id: "boxes", label: "Boxes" }, { id: "receipt", label: "Till receipt" }, { id: "window", label: "Window" }, { id: "ticket", label: "Ticket" }, { id: "letter", label: "Letter" }, { id: "cards", label: "Cards" }, { id: "total", label: "Total first" }, { id: "tray", label: "Tray" }, { id: "tiles", label: "Tiles" }] as const;

export function BagLead({ design, schemes, change, onSaveColours }: { design: any; schemes: any[]; change: Change; onSaveColours: (colours: OwnColours) => void }) {
  const look = pageDesign(design, "storefront");
  const set = (key: string, value: any, label: string) => change(d => writeDesignValue(d, key, value, "all"), { label });
  return <>
    <Tiles title="Where it opens" options={BAG_PLACES} value={look.cartDrawerSide || "right"} onPick={id => set("cartDrawerSide", id, `Bag: ${BAG_PLACES.find(p => p.id === id)!.label.toLowerCase()}`)}
      art={id => <span className="studio-bag-art" data-art={id} aria-hidden="true"><b /><i /></span>} />
    <Pills title="Look" options={BAG_LOOKS} value={BAG_LOOKS.some(l => l.id === look.cartDrawerDesign) ? look.cartDrawerDesign : "lines"} onPick={id => set("cartDrawerDesign", id === "lines" ? "" : id, `Bag look: ${BAG_LOOKS.find(l => l.id === id)!.label.toLowerCase()}`)} />
    <ColourChoice id="bag" settings={placeColours(look, "cartDrawer")} schemes={schemes} design={design} onSave={onSaveColours} onPatch={(patch, meta) => change(d => writePlaceColours(d, "cartDrawer", patch), meta || { label: "Colours of the bag" })} />
  </>;
}
