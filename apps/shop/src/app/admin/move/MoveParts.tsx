// The pieces the bring-over page is made of: the coloured icons, the rows, the drop area, the exact clicks for each old
// shop, and the two lists that open over it (Look through, and nothing else).
import { useMemo, useState, type DragEvent, type ReactNode } from "react";
import { Boxes, Calendar, Check, FileQuestion, FileText, Gift, Grid2x2, ImageOff, Link2, Newspaper, Package, ReceiptText, Store, Tag, Users } from "lucide-react";
import { HOME_SIGN } from "../moneySign";
import { FileButton } from "../overview/StageParts";
import { Dialog, PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { SPREADSHEET_ACCEPT } from "../spreadsheetFile";
import { needsWords, type MoveItem } from "./moveProducts";
import type { PartId } from "./moveTypes";
import { OLD_SHOPS, oldShop, type OldShopId } from "./oldShops";
import { fileWords } from "./readFiles";
import { KIND_WORDS, type FileKind, type MoveFile } from "./sortFiles";

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
export const MOVE_ACCEPT = `${SPREADSHEET_ACCEPT},.json,.xml,.rss,.atom`;

type Tone = "sky" | "lilac" | "mint" | "apricot";
const ICONS: Record<PartId | "stock" | "unknown", [typeof Store, Tone]> = {
  details: [Store, "sky"], products: [Package, "sky"], collections: [Grid2x2, "lilac"], services: [Calendar, "lilac"], pages: [FileText, "sky"], posts: [Newspaper, "sky"],
  stock: [Boxes, "sky"], customers: [Users, "lilac"], orders: [ReceiptText, "mint"], giftCards: [Gift, "mint"], discounts: [Tag, "apricot"], links: [Link2, "mint"], unknown: [FileQuestion, "apricot"],
};
export function PartIcon({ part }: { part: PartId | "stock" | "unknown" }) {
  const [Icon, tone] = ICONS[part];
  return <span className="mv-ic" data-tone={tone} aria-hidden="true"><Icon size={20} strokeWidth={1.75} /></span>;
}
export const Done = () => <span className="rp-stage-tick"><Check size={16} strokeWidth={2.5} aria-hidden /><span className="rp-sr-only">Done</span></span>;
/** A product's photo, or a quiet square with nothing in it. */
export function Pic({ url }: { url: string }) {
  const [broken, setBroken] = useState("");
  return url && broken !== url ? <img className="mv-pic" src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(url)} /> : <i className="mv-pic mv-nopic" aria-hidden="true"><ImageOff size={16} /></i>;
}

/** A group's small heading with one link at its end. */
export function Group({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="mv-group"><h4 className="rp-stage-group">{title}</h4>{children}</div>;
}

export function FileRows({ files, onRemove, onKind, disabled }: { files: MoveFile[]; onRemove: (id: string) => void; onKind: (id: string, kind: FileKind) => void; disabled?: boolean }) {
  const w = useShopWords();
  return (
    <ul className="rp-stage-card" aria-label="Your files">
      {files.map((f) => {
        const said = fileWords(f);
        return (
          <li key={f.id} className="rp-stage-row" data-file={f.kind}>
            <PartIcon part={f.kind} />
            <span className="rp-stage-row-words"><strong>{w(said.title)}</strong><small>{said.note}</small></span>
            {f.kind === "unknown" && (
              <select className="rp-select mv-kind" aria-label={`What is in ${f.name}?`} value="" disabled={disabled} onChange={(e) => onKind(f.id, e.target.value as FileKind)}>
                <option value="" disabled>Choose</option>
                {(Object.keys(KIND_WORDS) as FileKind[]).filter((k) => k !== "unknown").map((k) => <option key={k} value={k}>{KIND_WORDS[k]}</option>)}
              </select>
            )}
            <button type="button" className="rp-link-btn" disabled={disabled} onClick={() => onRemove(f.id)}>Remove<span className="rp-sr-only"> {f.name}</span></button>
          </li>
        );
      })}
    </ul>
  );
}

/** Where files land: dropped anywhere in it, or chosen. A phone only has the button. */
export function DropArea({ has, busy, onFiles }: { has: boolean; busy: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  const drag = (on: boolean) => (e: DragEvent) => { e.preventDefault(); setOver(on); };
  return (
    <div className="mv-drop" data-over={over || undefined} onDragOver={drag(true)} onDragEnter={drag(true)} onDragLeave={drag(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const list = [...(e.dataTransfer?.files || [])]; if (list.length && !busy) onFiles(list); }}>
      <strong>{busy ? "Reading your files…" : <><span className="mv-wide">{has ? "Drop more here" : "Drop your files here"}</span><span className="mv-narrow">{has ? "Add more" : "Add your files"}</span></>}</strong>
      <small>All together is fine. We work out which is which.</small>
      <FileButton className="rp-btn rp-btn-secondary mv-choose" accept={MOVE_ACCEPT} multiple disabled={busy} label="Files from your old shop" onFiles={onFiles}>Choose files</FileButton>
    </div>
  );
}

/** Which old shop, and the exact clicks there. */
export function ExactSteps({ who, services, onWho }: { who: OldShopId; services: boolean; onWho: (id: OldShopId) => void }) {
  const steps = services && who === "other" ? [
    { part: "Clients", clicks: "Your client list, then look for Export or Download" }, { part: "Services", clicks: "Your service menu, the same way. Any spreadsheet works" },
  ] : oldShop(who).steps;
  return (
    <div className="mv-steps">
      <div className="rp-stage-pills mv-shops" role="group" aria-label="Your old shop">
        {OLD_SHOPS.map((s) => <button key={s.id} type="button" className="rp-stage-pill" aria-pressed={who === s.id} onClick={() => onWho(s.id)}>{s.name}</button>)}
      </div>
      <ol className="rp-stage-card mv-clicks" aria-label={`Where to find your files: ${oldShop(who).name}`}>
        {steps.map((s, i) => <li key={s.part} className="rp-stage-row"><i aria-hidden="true">{i + 1}</i><span className="rp-stage-row-words"><strong>{s.part}</strong><small>{s.clicks}</small></span></li>)}
      </ol>
    </div>
  );
}

const AT_FIRST = 60;
/** Every product that would come over, each with a tick. */
export function LookThrough({ items, left, onLeft, onClose }: { items: MoveItem[]; left: Set<string>; onLeft: (left: Set<string>) => void; onClose: () => void }) {
  const w = useShopWords();
  const [only, setOnly] = useState(false);
  const [shown, setShown] = useState(AT_FIRST);
  const [find, setFind] = useState("");
  const needing = useMemo(() => items.filter((i) => i.needs || i.noPhoto), [items]);
  const list = (only ? needing : items).filter((i) => !find.trim() || i.title.toLowerCase().includes(find.trim().toLowerCase()));
  const tick = (key: string) => { const next = new Set(left); if (!next.delete(key)) next.add(key); onLeft(next); };
  return (
    <Dialog open size="lg" mark={null} onClose={onClose} title={w(plural(items.length, "book"))} footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
      <div className="mv-look">
        <div className="mv-look-top">
          {needing.length > 0 && <div className="rp-stage-pills" role="group" aria-label="Which ones">
            <button type="button" className="rp-stage-pill" aria-pressed={!only} onClick={() => setOnly(false)}>All {items.length.toLocaleString("en")}</button>
            <button type="button" className="rp-stage-pill" aria-pressed={only} onClick={() => setOnly(true)}>{needing.length.toLocaleString("en")} {needing.length === 1 ? "needs" : "need"} something</button>
          </div>}
          {items.length > 20 && <input className="rp-input" type="search" aria-label="Find one" placeholder="Find one" value={find} onChange={(e) => setFind(e.target.value)} />}
        </div>
        <ul className="mv-look-list">
          {list.slice(0, shown).map((i) => (
            <li key={i.key}><label className="rp-stage-row">
              <input type="checkbox" checked={!left.has(i.key)} onChange={() => tick(i.key)} />
              <Pic url={i.photo} />
              <span className="rp-stage-row-words"><strong>{i.title}</strong><small>{needsWords(i) || (i.hidden ? "Hidden in your old shop, so it waits as a draft" : typeof i.stock === "number" ? `${i.stock.toLocaleString("en")} in stock` : "Ready to sell")}</small></span>
              {i.price > 0 && <b>{HOME_SIGN}{i.price.toFixed(2)}</b>}
            </label></li>
          ))}
        </ul>
        {!list.length && <p className="rp-stage-note">{w("No books match that.")}</p>}
        {list.length > shown && <p className="rp-stage-links"><button type="button" className="rp-link-btn" onClick={() => setShown(shown + 200)}>Show more</button></p>}
        {needing.length > 0 && <p className="rp-stage-note">Anything missing a photo or price waits as a draft.</p>}
      </div>
    </Dialog>
  );
}
