// The pieces the bring-over page is made of: the coloured icons, the rows, the drop area, the exact clicks for each old
// shop, and the two lists that open over it (Look through, and nothing else).
import { useId, useMemo, useState, type DragEvent, type ReactNode } from "react";
import { Boxes, Calendar, Check, FileQuestion, FileText, Gift, Grid2x2, ImageOff, Link2, Newspaper, Package, ReceiptText, Store, Tag, Users } from "lucide-react";
import { HOME_SIGN, MONEY_NAME, SHOP_CURRENCY } from "../moneySign";
import { FileButton } from "../overview/StageParts";
import { Dialog, PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { SPREADSHEET_ACCEPT } from "../spreadsheetFile";
import { changedPrice, needsWords, type MoveItem } from "./moveProducts";
import type { PartId } from "./moveTypes";
import { OLD_SHOPS, oldShop, type OldShopId } from "./oldShops";
import { fileWords } from "./readFiles";
import type { SoFar } from "./readOld";
import { KIND_WORDS, type FileKind, type MoveFile } from "./sortFiles";
import { AmountInput } from "../riso/AmountInput";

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

/** What has been found so far, while the old shop is being read. */
export function ReadingCard({ so, onEnough, enough }: { so: SoFar; onEnough: () => void; enough: boolean }) {
  const w = useShopWords();
  const p = so.products, more = !!p && !p.done;
  const rows: { part: PartId; title: string; note?: string; done: boolean }[] = [
    { part: "products", title: p ? w(more && p.of > p.n ? `${p.n.toLocaleString("en")} of ${plural(p.of, "book")}` : `${plural(p.n, "book")}${more ? " so far" : ""}`) : w("Looking for your books"), done: !!p?.done },
    { part: "collections", title: so.collections ? plural(so.collections, "collection") : so.collections === 0 ? "No collections" : "Collections", done: so.collections !== undefined },
    { part: "pages", title: so.pages ? plural(so.pages, "page") : so.pagesDone ? "No pages" : "Pages", done: !!so.pagesDone },
    { part: "posts", title: so.posts ? plural(so.posts, "post") : so.posts === 0 ? "No journal posts" : "Journal posts", done: so.posts !== undefined },
  ];
  return (
    <ul className="rp-stage-card mv-run mv-reading" aria-label="What we have found so far">
      {rows.map((r) => (
        <li key={r.part} className="rp-stage-row" data-state={r.done ? "done" : r.part === "products" ? "doing" : "waiting"}>
          {r.done ? <Done /> : <PartIcon part={r.part} />}
          <span className="rp-stage-row-words"><strong>{r.title}</strong>
            {r.part === "products" && !r.done && <span className="rp-stage-meter" data-looking={!p?.of || undefined} role="progressbar" aria-label={r.title} aria-valuemin={0} aria-valuemax={p?.of || undefined} aria-valuenow={p?.of ? p.n : undefined}><i style={{ width: p?.of ? `${Math.max(3, (p.n / p.of) * 100)}%` : undefined }} /></span>}
          </span>
          {r.part === "products" && more && p.n > 0 && <button type="button" className="rp-link-btn" disabled={enough} onClick={onEnough}>{enough ? "Stopping…" : "That's enough"}</button>}
        </li>
      ))}
    </ul>
  );
}

/** "US dollars", "British pounds" (`one`: "US dollar"). */
const moneyName = (code: string, one = false) => {
  try { return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "name", maximumFractionDigits: 0 }).format(one ? 1 : 2).replace(/^[\d.,\s]+/, ""); } catch { return code; }
};
/** "US$28" and "CA$38": the sign as someone from the other country reads it, so two kinds of dollar never look the same. */
const inMoney = (n: number, code: string) => {
  try { return new Intl.NumberFormat(code === "USD" ? "en-CA" : "en-US", { style: "currency", currency: code, ...(Number.isInteger(n) ? { maximumFractionDigits: 0 } : {}) }).format(n); } catch { return `${n} ${code}`; }
};

/** The old shop's prices are in another currency: change them, at a rate the owner can see and alter, or keep the numbers. */
export function PriceAsk({ from, change, rate, sample, onChange, onRate }: {
  from: string; change: boolean; rate: string; sample?: { title: string; price: number }; onChange: (change: boolean) => void; onRate: (rate: string) => void;
}) {
  const id = useId();
  const n = Number(rate);
  return (
    <section className="rp-stage-card mv-money" aria-label="Your prices">
      <div className="mv-money-top"><strong>Your old prices are in {moneyName(from)}</strong>
        <div className="rp-stage-pills" role="group" aria-label="What to do with them">
          <button type="button" className="rp-stage-pill" aria-pressed={change} onClick={() => onChange(true)}>Change to {MONEY_NAME}</button>
          <button type="button" className="rp-stage-pill" aria-pressed={!change} onClick={() => onChange(false)}>Keep the same numbers</button>
        </div>
      </div>
      {change && <label className="rp-stage-ask" htmlFor={id}>1 {moneyName(from, true)} is worth<span className="rp-stage-inset"><em>{HOME_SIGN}</em><AmountInput rate id={id} className="rp-input" placeholder="0.00" value={rate} onChange={(e) => onRate(e.target.value)} /></span></label>}
      {sample && (!change || n > 0) && <small>{sample.title}: {inMoney(sample.price, from)} becomes {inMoney(change ? changedPrice(sample.price, n) : sample.price, SHOP_CURRENCY)}{change ? ". You can change any price later." : "."}</small>}
      {change && !(n > 0) && <small>Type what one is worth, or keep the same numbers.</small>}
    </section>
  );
}

/** Pages, posts or collections, each with a tick. */
export interface PickItem { key: string; title: string; note: string }
export function PickList({ title, items, left, onLeft, onClose }: { title: string; items: PickItem[]; left: Set<string>; onLeft: (left: Set<string>) => void; onClose: () => void }) {
  const none = items.every((i) => left.has(i.key));
  const tick = (keys: string[], off: boolean) => { const next = new Set(left); for (const k of keys) if (off) next.add(k); else next.delete(k); onLeft(next); };
  return (
    <Dialog open size="md" mark={null} onClose={onClose} title={title} footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
      <div className="mv-look">
        <p className="rp-stage-links"><button type="button" className="rp-link-btn" onClick={() => tick(items.map((i) => i.key), !none)}>{none ? "Tick them all" : "Untick them all"}</button></p>
        <ul className="mv-look-list">
          {items.map((i) => (
            <li key={i.key}><label className="rp-stage-row">
              <input type="checkbox" checked={!left.has(i.key)} onChange={() => tick([i.key], !left.has(i.key))} />
              <span className="rp-stage-row-words"><strong>{i.title}</strong>{i.note && <small>{i.note}</small>}</span>
            </label></li>
          ))}
        </ul>
      </div>
    </Dialog>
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
