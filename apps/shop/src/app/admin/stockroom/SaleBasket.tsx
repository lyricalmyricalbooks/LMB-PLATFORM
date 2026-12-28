// Record a sale (24 December 2026): one sale of any number of products, found by name, barcode or photo, with how they
// paid and who bought it. The Sales records window and the Record a sale page share it. Each product is saved as its own
// row (recordSale.ts), one after the other: if one can't be saved, what was saved leaves the list and the rest stays.
import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { fmt } from "@stockroom/money.js";
import { bookCurrencyCode } from "@stockroom/currency-migration.js";
import { localDay } from "@stockroom/calendar-day.js";

import { NOBODY_YET, PersonFinder, type Who } from "../PersonFinder";
import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import { Dialog, GhostButton, IconButton, PrimaryButton, SearchField, SecondaryButton, TextArea, TextField } from "../riso/components";
import { Chips, FootSum, Pan, Stepper, TwoCols } from "../riso/popup";
import { copyWord, useShopWords } from "../shopWords";
import { addSale, blankAbout, checkBasket, newSaleId, PAID_HOW, priceOf, SALE_CHANNELS, type SaleAbout, type SaleAboutErrors, type SaleFormErrors, type SaleLine } from "./recordSale";
import { SaveNoteLine, type useStockroomSave } from "./SaleWriter";
import type { StockBook, StockroomRecords } from "./stockroomData";
import { findItems, tillItems, totalsOf, type TillItem } from "./till";
import "./stockroom.css";
import "./sales.css";
import "./boards.css";
import { AmountInput } from "../riso/AmountInput";

type Hist = { hist?: Array<{ date?: string; voided?: unknown; sheetsId?: unknown }> } | undefined;

/** The products to tap: sold most recently first, then by name. */
export function quickPicks(records: StockroomRecords, max = 6) {
  const last = (id: string) => ((records.states[id] as Hist)?.hist || [])
    .reduce((d, h) => (!h.voided && String(h.date || "") > d ? String(h.date) : d), "");
  return records.books.map((b) => ({ id: b.id, title: String(b.title || b.id), last: last(b.id) }))
    .sort((a, b) => b.last.localeCompare(a.last) || a.title.localeCompare(b.title)).slice(0, max);
}

export function useSaleBasket(records: StockroomRecords, save: ReturnType<typeof useStockroomSave>) {
  const w = useShopWords();
  const books = records.books;
  const start = (): SaleLine[] => (books.length === 1 ? [{ id: newSaleId(), bookId: books[0].id, qty: "1", price: priceOf(books[0]) }] : []);
  const [lines, setLines] = useState<SaleLine[]>(start);
  const [about, setAbout] = useState<SaleAbout>(() => blankAbout());
  const [errors, setErrors] = useState<{ lines: Record<string, SaleFormErrors>; about: SaleAboutErrors; none?: boolean }>({ lines: {}, about: {} });
  const [saving, setSaving] = useState(false);
  // A fresh sale also clears who bought it, which the finder keeps to itself.
  const [round, setRound] = useState(0);
  const bookOf = (id: string) => books.find((b) => b.id === id);
  const onHand = (bookId: string) => { const n = Number(records.states[bookId]?.stock); return Number.isFinite(bookOf(bookId)?.maxPrint as number) && Number.isFinite(n) ? n : null; };
  const reset = () => { setLines(start()); setAbout(blankAbout()); setErrors({ lines: {}, about: {} }); setRound((n) => n + 1); };

  // A product whose save went through later (the connection came back) leaves the list by itself.
  useEffect(() => {
    const stored = (l: SaleLine) => ((records.states[l.bookId] as Hist)?.hist || []).some((h) => h.sheetsId === l.id);
    setLines((all) => (all.some(stored) ? all.filter((l) => !stored(l)) : all));
  }, [records]);

  const add = (bookId: string) => {
    const book = bookOf(bookId);
    if (!book) return;
    setErrors((e) => ({ ...e, none: false }));
    setLines((all) => (all.some((l) => l.bookId === bookId)
      ? all.map((l) => (l.bookId === bookId ? { ...l, qty: String((Math.floor(Number(l.qty)) || 0) + 1) } : l))
      : [...all, { id: newSaleId(), bookId, qty: "1", price: priceOf(book) }]));
  };
  const change = (id: string, patch: Partial<SaleLine>) => { setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l))); setErrors((e) => ({ ...e, lines: { ...e.lines, [id]: {} } })); };
  const drop = (id: string) => setLines((all) => all.filter((l) => l.id !== id));
  const tell = (patch: Partial<SaleAbout>) => setAbout((a) => ({ ...a, ...patch }));

  const amounts = lines.map((l) => { const b = bookOf(l.bookId) as StockBook; return { cur: bookCurrencyCode(b), amount: Math.round((Number(l.qty) || 0) * (Number(l.price) || 0) * 100) / 100 }; });
  const total = totalsOf(amounts).map((t) => fmt(t.amount, t.cur)).join(" + ");
  const count = lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);

  /** Resolves true once every product is saved. */
  async function submit(): Promise<boolean> {
    if (saving || save.busy) return false;
    const checked = checkBasket(lines, about, books, w, onHand);
    if (!checked.ok) { setErrors(checked); return false; }
    setErrors({ lines: {}, about: {} });
    setSaving(true);
    try {
      const all = checked.sales;
      for (const [i, { id, sale }] of all.entries()) {
        const book = bookOf(sale.bookId)!;
        const done = i < all.length - 1 ? `Saved ${i + 1} of ${all.length}.` : all.length === 1 ? `Sale recorded: ${sale.qty} × ${book.title}.` : `Sale recorded: ${count} ${copyWord(w, count)}, ${total}.`;
        if (!(await save.run(sale.bookId, addSale(sale, book, id, w), done))) return false;
        setLines((now) => now.filter((l) => l.id !== id));
      }
      return true;
    } finally { setSaving(false); }
  }
  return { books, lines, about, errors, add, change, drop, tell, bookOf, onHand, total, count, submit, reset, round, saving: saving || save.busy };
}
export type SaleBasket = ReturnType<typeof useSaleBasket>;

/** Search, scan or tap what was sold. A second tap adds one more. */
export function SalePicker({ basket, records, max = 6 }: { basket: SaleBasket; records: StockroomRecords; max?: number }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const [typed, setTyped] = useState("");
  const [all, setAll] = useState(false);
  const items = useMemo(() => tillItems({ ...records, extras: [] }), [records]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const lately = useMemo(() => quickPicks(records, max).flatMap((p) => byId.get(p.id) || []), [records, byId, max]);
  const found: TillItem[] = typed.trim() ? findItems(items, typed).slice(0, 12) : all ? items : lately;
  const enter = () => { if (typed.trim() && found[0]) { basket.add(found[0].id); setTyped(""); } };
  return (
    <>
      <SearchField label={w("Find a book")} placeholder="Type a name or scan a barcode" value={typed} autoComplete="off" data-autofocus
        onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enter(); } }} />
      {found.length ? (
        <ul className="rp-pop-picks" aria-label={typed.trim() ? "Found" : all ? w("All books") : w("Books sold lately")}>
          {found.map((p) => {
            const inSale = Number(basket.lines.find((l) => l.bookId === p.id)?.qty) || 0;
            const left = basket.onHand(p.id);
            return (
              <li key={p.id}><button type="button" aria-pressed={inSale > 0} disabled={left === 0} onClick={() => basket.add(p.id)}
                aria-label={`Add ${p.title}, ${fmt(p.price, p.cur)}${left != null ? `, ${left} left` : ""}${inSale ? `, ${inSale} in this sale` : ""}`}>
                <Photo src={photoOf(p) || p.photo} name={p.title} />
                <span>{p.title}</span>
                <small>{fmt(p.price, p.cur)}{left != null && <em>{left > 0 ? `${left} left` : "None left"}</em>}</small>
                {inSale > 0 && <b aria-hidden="true">{inSale}</b>}
              </button></li>
            );
          })}
        </ul>
      ) : <p className="rp-hint">Nothing here matches “{typed.trim()}”.</p>}
      {!typed.trim() && items.length > max && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAll((v) => !v)}>{all ? "Only what sold lately" : `Show all ${items.length}`}</GhostButton>}
    </>
  );
}

/** What is in the sale: how many of each and for how much, both free to change. */
export function SaleLines({ basket }: { basket: SaleBasket }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  if (!basket.lines.length) {
    return <p className="sb-none" data-error={basket.errors.none || undefined} role={basket.errors.none ? "alert" : undefined}>{w("Choose the book that was sold.")}</p>;
  }
  return (
    <>
      <ul className="sb-lines" aria-label="This sale">
        {basket.lines.map((l) => {
          const book = basket.bookOf(l.bookId)!;
          const e = basket.errors.lines[l.id] || {};
          const qty = Math.floor(Number(l.qty)) || 0;
          const left = basket.onHand(l.bookId);
          const cur = bookCurrencyCode(book);
          const list = priceOf(book);
          return (
            <li key={l.id}>
              <Photo src={photoOf({ id: book.id, title: book.title })} name={String(book.title)} size={48} />
              <div className="sb-line-name"><strong>{book.title}</strong>
                <span>{left != null ? `${left} → ${Math.max(0, left - qty)} left` : ""}{list && Number(l.price) !== Number(list) ? `${left != null ? " · " : ""}usually ${fmt(Number(list), cur)}` : ""}</span></div>
              <IconButton label={`Take ${book.title} out`} onClick={() => basket.drop(l.id)}><X size={16} aria-hidden /></IconButton>
              <div className="sb-line-nums">
                <Stepper of={String(book.title)} value={l.qty} max={left} invalid={!!e.qty} onChange={(qty) => basket.change(l.id, { qty })} />
                <label className="rp-pop-each"><span>{cur}</span>
                  <AmountInput type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Price each, ${book.title}`} aria-invalid={!!e.price || undefined} value={l.price} onChange={(ev) => basket.change(l.id, { price: ev.target.value })} />
                  <span>each</span></label>
              </div>
              {(e.qty || e.price || e.bookId) && <p className="rp-error-text" role="alert">{e.qty || e.price || e.bookId}</p>}
            </li>
          );
        })}
      </ul>
      <p className="sb-total"><span>Total</span><strong>{basket.total}</strong></p>
    </>
  );
}

export function SalePaid({ basket }: { basket: SaleBasket }) {
  const { about, tell } = basket;
  return (
    <>
      <Chips label="How they paid" hideLabel options={PAID_HOW} value={(about.how || null) as (typeof PAID_HOW)[number]["value"] | null} onChange={(v) => tell({ how: about.how === v ? "" : v })} />
      {about.how === "other" && <TextField label="How did they pay?" placeholder="Cheque, gift voucher" value={about.howText} maxLength={60} onChange={(e) => tell({ howText: e.target.value })} />}
    </>
  );
}

const dayBefore = (day: string) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
/** Today, Yesterday or any day before. */
export function DayChips({ label, value, onChange, error }: { label: string; value: string; onChange: (day: string) => void; error?: string }) {
  const today = localDay();
  const [other, setOther] = useState(value !== today && value !== dayBefore(today));
  return (
    <div className="rp-pop-finder">
      <Chips label={label} options={[{ value: "today", label: "Today" }, { value: "yesterday", label: "Yesterday" }, { value: "other", label: "Another day" }]}
        value={other ? "other" : value === today ? "today" : "yesterday"}
        onChange={(v) => { setOther(v === "other"); if (v !== "other") onChange(v === "today" ? today : dayBefore(today)); }} />
      {(other || error) && <TextField label="Date" type="date" max={today} value={value} error={error} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

export function SaleBuyer({ basket }: { basket: SaleBasket }) {
  const [who, setWho] = useState<Who>(NOBODY_YET);
  return <PersonFinder value={who} needs="name" onChange={(p) => { setWho(p); basket.tell({ customer: p.name, email: p.email }); }} />;
}

export function RecordSaleDialog({ open, onClose, records, save }: {
  open: boolean; onClose: () => void; records: StockroomRecords; save: ReturnType<typeof useStockroomSave>;
}) {
  const w = useShopWords();
  const basket = useSaleBasket(records, save);
  const [more, setMore] = useState(false);
  const [last, setLast] = useState("");
  const { about, tell, errors, count, lines } = basket;
  useEffect(() => { if (open) { basket.reset(); setMore(false); setLast(""); } }, [open]);
  const send = async (again: boolean) => {
    const said = `Recorded: ${count} ${copyWord(w, count)}, ${basket.total}.`;
    if (!(await basket.submit())) return;
    if (!again) { onClose(); return; }
    // The next sale of the same day or fair starts where this one was.
    const { chan, date } = about;
    basket.reset(); basket.tell({ chan, date }); setLast(said);
  };
  return (
    <Dialog open={open} onClose={basket.saving ? () => {} : onClose} size="wide" title="Record a sale" unsaved={lines.length > 0 && records.books.length > 1}
      description={w("Copies sold by hand, at a fair or anywhere the stockroom didn't see.")}
      footerStart={<FootSum title={lines.length ? `${count} ${copyWord(w, count)}, ${basket.total}` : "Nothing in this sale yet"}>{lines.length ? "Stock drops as soon as you save." : last}</FootSum>}
      footer={<>
        <SecondaryButton onClick={() => void send(true)} disabled={basket.saving || !lines.length}>Save and add another</SecondaryButton>
        <PrimaryButton onClick={() => void send(false)} busy={basket.saving}>{basket.saving ? "Saving…" : "Record sale"}</PrimaryButton>
      </>}>
      <SaveNoteLine note={save.note?.tone === "error" ? save.note : null} />
      <TwoCols key={basket.round}
        left={<>
          <Pan title="What sold"><SalePicker basket={basket} records={records} /></Pan>
          <Pan title="Who bought it"><SaleBuyer basket={basket} /></Pan>
        </>}
        right={<>
          <Pan title="This sale"><SaleLines basket={basket} /></Pan>
          <Pan title="How they paid"><SalePaid basket={basket} /></Pan>
          <Pan title="When and where">
            <DayChips label="When" value={about.date} error={errors.about.date} onChange={(date) => tell({ date })} />
            <Chips label="Where" options={SALE_CHANNELS} value={about.chan} onChange={(chan) => tell({ chan })} />
            {more || errors.about.num || errors.about.notes ? <>
              <TextField label="Order number (optional)" value={about.num} error={errors.about.num} onChange={(e) => tell({ num: e.target.value })} />
              <TextArea label="Note (optional)" rows={2} value={about.notes} error={errors.about.notes} onChange={(e) => tell({ notes: e.target.value })} />
            </> : <GhostButton size="sm" className="rp-pop-more" icon={<Plus size={16} aria-hidden />} onClick={() => setMore(true)}>Order number or note</GhostButton>}
          </Pan>
        </>} />
    </Dialog>
  );
}
