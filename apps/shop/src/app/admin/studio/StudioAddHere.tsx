// Put your product here (26 December 2026): a click on one of the starter's samples asks for a photo, a name and a price
// right beside it, and the product takes that place in the owner's own website. A sheet from the bottom on a phone.
// Several photos at once make several products. Saved the way "Your first product" saves (overview/QuickFirstProduct.tsx).
import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { ImagePlus, X } from "lucide-react";
import { adminApi } from "../api";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { SHOP_CURRENCY } from "../moneySign";
import { nameFromFile, productBase, typedPrice } from "../overview/openerProducts";
import { IconButton, PrimaryButton, useFocusTrap } from "../riso/components";
import { useShopWords } from "../shopWords";
import { friendlyError } from "./friendlyError";

/** Where the clicked sample is on the screen, and the category its row shows. */
export type AddHereSpot = { at: { left: number; top: number; width: number; height: number } | null; category: string };
export type NewProduct = { key: number; file: File | null; url: string; name: string; price: string; stock: string };
type Wrong = { key: number; field: "photo" | "name" | "price" | "stock" | "save"; words: string };

const EDGE = 16;
/** Beside the sample, on the side with room, and always whole on the screen. */
export function placeAddHere(at: AddHereSpot["at"], size: { width: number; height: number }, screen: { width: number; height: number }) {
  const inside = (v: number, most: number) => Math.max(EDGE, Math.min(v, most));
  const right = screen.width - size.width - EDGE, bottom = screen.height - size.height - EDGE;
  if (!at) return { left: inside((screen.width - size.width) / 2, right), top: inside((screen.height - size.height) / 2, bottom) };
  const after = at.left + at.width + EDGE;
  return { left: after <= right ? after : inside(at.left - size.width - EDGE, right), top: inside(at.top, bottom) };
}

/** The first thing missing from a product, in the owner's words; null when it can be sold. */
export function missingFrom(p: NewProduct, isBook: boolean): Omit<Wrong, "key"> | null {
  if (!p.file) return { field: "photo", words: "Add a photo so shoppers can see it." };
  if (!p.name.trim()) return { field: "name", words: isBook ? "Give it a title." : "Give it a name." };
  if (!(typedPrice(p.price) > 0)) return { field: "price", words: "Add a price above 0." };
  if (!/^\d{1,6}$/.test(p.stock.trim())) return { field: "stock", words: "Say how many you have, such as 10." };
  return null;
}

/** The window itself: beside what was clicked, or a sheet on a phone. A click beside it closes it only while nothing is typed. */
export function AddHereWindow({ spot, narrow, title, kind, kept, busy, changed, onClose, onSave, foot, children }: {
  spot: AddHereSpot; narrow: boolean; title: string; kind: string; /** Something is typed. */ kept: boolean; busy: boolean;
  /** Changes when the window grows or shrinks, so it stays whole on the screen. */ changed: unknown;
  onClose: () => void; onSave: () => void; foot: { label: string; onClick: () => void }[]; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), titleId = useId();
  const slip = () => { if (!kept && !busy) onClose(); };
  useFocusTrap(box, true, slip);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const put = () => { const b = box.current; if (b && !narrow) setPlace(placeAddHere(spot.at, { width: b.offsetWidth, height: b.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })); };
    put();
    window.addEventListener("resize", put);
    return () => window.removeEventListener("resize", put);
  }, [spot.at, narrow, changed]);
  return <div className="studio-addhere-back" data-sheet={narrow || undefined} onPointerDown={e => { if (e.target === e.currentTarget) slip(); }}>
    <div ref={box} className="studio-addhere" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-studio-add-here={kind} style={narrow ? undefined : place || { left: 0, top: 0, visibility: "hidden" }}>
      <div className="studio-addhere-head"><h2 id={titleId}>{title}</h2><IconButton label="Close" onClick={onClose} disabled={busy}><X size={18} aria-hidden="true" /></IconButton></div>
      <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); onSave(); }}>{children}</form>
      {foot.length > 0 && <div className="studio-addhere-foot">{foot.map(f => <button key={f.label} type="button" disabled={busy} onClick={f.onClick}>{f.label}</button>)}</div>}
    </div>
  </div>;
}

let keys = 0;
const blank = (file: File | null = null): NewProduct => ({ key: ++keys, file, url: file ? URL.createObjectURL(file) : "", name: file ? nameFromFile(file.name) : "", price: "", stock: "1" });

export function StudioAddHere({ spot, sells, narrow, onSaved, onLook, onHide, onClose }: {
  spot: AddHereSpot; sells?: string | null; narrow: boolean;
  /** The products that are in the shop now. Called even when a later one of several could not be saved. */
  onSaved: (made: any[]) => void;
  /** The settings of the row the sample sits in; null when nothing on the page was clicked. */
  onLook: (() => void) | null;
  onHide: (() => void) | null; onClose: () => void;
}) {
  const w = useShopWords(), isBook = w("book") === "book", ids = useId();
  const several = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<NewProduct[]>(() => [blank()]);
  const [inRow, setInRow] = useState(true), [saving, setSaving] = useState(0), [wrong, setWrong] = useState<Wrong | null>(null);
  const many = items.length > 1, busy = saving > 0, one = items[0];
  const started = items.some(p => p.file || p.name.trim() || p.price.trim());
  const urls = useRef(new Set<string>());
  useEffect(() => { for (const p of items) if (p.url) urls.current.add(p.url); }, [items]);
  useEffect(() => { const made = urls.current; return () => made.forEach(url => URL.revokeObjectURL(url)); }, []);

  const set = (key: number, patch: Partial<NewProduct>) => { setItems(list => list.map(p => (p.key === key ? { ...p, ...patch } : p))); setWrong(null); };
  /** One photo goes on the product being made; more than one makes a product of each. */
  const take = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    if (!files.length) return;
    const [next, ...rest] = files.map(f => blank(f));
    setWrong(null);
    setItems(list => list.length > 1 ? [...list, next, ...rest] : [{ ...list[0], file: next.file, url: next.url, name: list[0].name || next.name }, ...rest]);
  };
  const save = async () => {
    if (busy) return;
    for (const p of items) { const m = missingFrom(p, isBook); if (m) { setWrong({ key: p.key, ...m }); return; } }
    const made: any[] = [];
    setWrong(null);
    for (const p of items) {
      setSaving(made.length + 1);
      try {
        const photo = await uploadBookPhoto(p.file!);
        made.push(await adminApi.createBook({ ...productBase(sells, isBook ? "printed-books" : ""), title: p.name.trim(), retailPrice: typedPrice(p.price), description: "", stockLevel: Number(p.stock.trim()),
          status: "published", coverImage: photo.url, photos: [photo], ...(spot.category && inRow ? { categories: [spot.category] } : {}) }));
      } catch (err) {
        // The ones before it are in the shop: only what is left stays here to try again.
        setSaving(0); setItems(items.slice(made.length)); setWrong({ key: p.key, field: "save", words: friendlyError(err, isBook ? "save your book" : "save your product") });
        if (made.length) onSaved(made);
        return;
      }
    }
    onSaved(made); onClose();
  };

  const bad = (p: NewProduct, field: Wrong["field"]) => wrong?.key === p.key && wrong.field === field || undefined;
  const nameBox = (p: NewProduct) => <input id={`${ids}-name-${p.key}`} className="rp-input" value={p.name} maxLength={200} disabled={busy} aria-label={many ? (isBook ? "Title" : "Name") : undefined} aria-invalid={bad(p, "name")} placeholder="What is it called?" onChange={e => set(p.key, { name: e.target.value })} />;
  const priceBox = (p: NewProduct) => <span className="studio-addhere-price"><input id={`${ids}-price-${p.key}`} className="rp-input" inputMode="decimal" value={p.price} disabled={busy} aria-label={many ? "Price" : undefined} aria-invalid={bad(p, "price")} placeholder="0.00"
    onChange={e => set(p.key, { price: e.target.value })} onBlur={() => { const n = typedPrice(p.price); if (n > 0) set(p.key, { price: n.toFixed(2) }); }} /><em>{SHOP_CURRENCY}</em></span>;
  const stockBox = (p: NewProduct) => <span className="studio-addhere-stock"><input id={`${ids}-stock-${p.key}`} className="rp-input" inputMode="numeric" value={p.stock} disabled={busy} aria-label={many ? "In stock" : undefined} aria-invalid={bad(p, "stock")} onChange={e => set(p.key, { stock: e.target.value })} /><em aria-hidden="true">in stock</em></span>;

  return <AddHereWindow spot={spot} narrow={narrow} title={many ? w("Put your books here") : w("Put your book here")} kind={many ? "several" : "one"} kept={started} busy={busy} changed={`${items.length} ${wrong?.words}`} onClose={onClose} onSave={() => void save()}
    foot={many ? [] : [...(onLook ? [{ label: "Change how this row looks", onClick: onLook }] : []), ...(onHide ? [{ label: "Hide the samples", onClick: onHide }] : [])]}>
    {!many ? <>
      <label className="studio-addhere-photo" data-filled={one.url ? "" : undefined} data-wrong={bad(one, "photo")}>
        {one.url ? <><img src={one.url} alt="" /><span>Change the photo</span></> : <><ImagePlus size={22} aria-hidden="true" /><strong>Add a photo</strong><small>One is enough to start</small></>}
        <input type="file" accept="image/*" className="rp-sr-only" data-autofocus="" disabled={busy} onChange={take} />
      </label>
      <div className="studio-addhere-field"><label htmlFor={`${ids}-name-${one.key}`}>{isBook ? "Title" : "Name"}</label>{nameBox(one)}</div>
      <div className="studio-addhere-pair">
        <div className="studio-addhere-field"><label htmlFor={`${ids}-price-${one.key}`}>Price</label>{priceBox(one)}</div>
        <div className="studio-addhere-field"><label htmlFor={`${ids}-stock-${one.key}`}>In stock</label>{stockBox(one)}</div>
      </div>
    </> : <>
      <div className="studio-addhere-titles" aria-hidden="true"><span>{isBook ? "Title" : "Name"}</span><span>Price</span><span>In stock</span></div>
      <ul className="studio-addhere-list">{items.map(p => <li key={p.key} data-wrong={wrong?.key === p.key || undefined}>
        <img src={p.url} alt="" />{nameBox(p)}{priceBox(p)}{stockBox(p)}
        <IconButton label={`Leave out ${p.name || "this photo"}`} disabled={busy} onClick={() => { setItems(list => list.filter(x => x.key !== p.key)); setWrong(null); }}><X size={16} aria-hidden="true" /></IconButton>
      </li>)}</ul>
    </>}
    {spot.category && <label className="studio-addhere-tick"><input type="checkbox" checked={inRow} disabled={busy} onChange={e => setInRow(e.target.checked)} />Show {many ? "them" : "it"} in “{spot.category}”</label>}
    {wrong && <p role="alert" className="studio-addhere-wrong">{wrong.words}</p>}
    <PrimaryButton type="submit" disabled={busy}>{busy ? (many ? `Adding ${saving} of ${items.length}…` : "Adding it…") : many ? `Put ${items.length} in my shop` : "Put it in my shop"}</PrimaryButton>
    <button type="button" className="studio-addhere-more" disabled={busy} onClick={() => several.current?.click()}>{many ? "Add more photos" : "Add several photos at once"}</button>
    <input ref={several} type="file" accept="image/*" multiple hidden aria-label="Several photos" onChange={take} />
  </AddHereWindow>;
}
