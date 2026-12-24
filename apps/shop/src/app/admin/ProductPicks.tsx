// Products to tap, each with its photo, found by typing part of the name (24 December 2026). Used wherever a window adds
// products to something: an order to pay, a members' box, a collection, a launch, an offer.
import { useMemo, useState, type ReactNode } from "react";
import { displayPrice } from "../features/site/displayPrice";
import { amountText, MONEY_SIGN } from "./moneySign";
import { productPhoto } from "./productPhoto";
import { Check } from "lucide-react";
import { Photo } from "./riso/board";
import { Chips } from "./riso/popup";
import { GhostButton, SearchField } from "./riso/components";
import { useShopWords } from "./shopWords";

/** Products shown before anything is typed. */
const FIRST = 9;

/** What it sells for today, under its name. */
export const priceNote = (b: any): string => { const p = displayPrice(b); return p > 0 ? `${MONEY_SIGN}${amountText(p)}` : "No price yet"; };

const kindsOf = (b: any): string[] => (Array.isArray(b?.categories) ? b.categories : []).filter((c: unknown) => typeof c === "string" && c);

export function ProductPicks({ books, inIt, note, onPick, where, tick, locked, onMany }: {
  books: any[]; /** How many are in it so far, by product id. */ inIt: (id: string) => number; note?: (book: any) => ReactNode; onPick: (book: any) => void;
  /** Said after the count: "in this order". */ where: string; /** Picked or not, instead of how many: a press takes it out again. */ tick?: boolean;
  /** Can't be picked here: true when it is already there, or the words that say why. */ locked?: (id: string) => boolean | string; /** Offers every product found in one press. */ onMany?: (books: any[], on: boolean) => void;
}) {
  const w = useShopWords();
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [kind, setKind] = useState("");
  const kinds = useMemo(() => {
    const count = new Map<string, number>();
    if (tick) for (const b of books) for (const k of kindsOf(b)) count.set(k, (count.get(k) || 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
  }, [books, tick]);
  const sorted = useMemo(() => [...books].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""))).filter((b) => !kind || kindsOf(b).includes(kind)), [books, kind]);
  const typed = find.trim().toLowerCase();
  const matches = typed ? sorted.filter((b) => String(b.title || "").toLowerCase().includes(typed)) : sorted;
  const found = typed ? matches.slice(0, tick ? 60 : 12) : all ? sorted : sorted.slice(0, FIRST);
  const free = matches.filter((b) => !locked?.(b.id));
  const every = free.length > 0 && free.every((b) => inIt(b.id) > 0);
  const pick = (book: any) => { if (locked?.(book.id)) return; onPick(book); if (!tick) setFind(""); };
  return (
    <>
      <SearchField label={w("Find a product")} placeholder="Type part of the name" value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (typed && found[0]) pick(found[0]); } }} />
      {kinds.length > 1 && <Chips label="Show" hideLabel options={[{ value: "", label: "Everything" }, ...kinds.map((k) => ({ value: k, label: k }))]} value={kind} onChange={setKind} />}
      {found.length ? (
        <ul className="rp-pop-picks" aria-label={typed ? "Found" : w("Products")}>
          {found.map((b) => {
            const n = inIt(b.id); const lock = locked?.(b.id); const why = typeof lock === "string" ? lock : ""; const there = lock === true; const name = b.title || "No name yet";
            return (
              <li key={b.id}><button type="button" aria-pressed={n > 0 || there} disabled={!!lock} onClick={() => pick(b)}
                aria-label={why ? `${name}, ${why}` : there ? `${name}, already ${where}` : tick ? name : `Add ${name}${n ? `, ${n} ${where}` : ""}`}>
                <Photo src={productPhoto(b)} name={String(name)} />
                <span>{name}</span>
                {why ? <small>{why}</small> : there ? <small>Already {where}</small> : note && <small>{note(b)}</small>}
                {(n > 0 || there) && <b aria-hidden="true">{tick || there ? <Check size={14} strokeWidth={3} /> : n}</b>}
              </button></li>
            );
          })}
        </ul>
      ) : <p className="rp-hint">{typed ? `Nothing here matches “${find.trim()}”.` : w("There are no products to sell yet.")}</p>}
      {(onMany && free.length > 1) || (!typed && sorted.length > FIRST) ? (
        <div className="rp-pop-morerow">
          {!typed && sorted.length > FIRST && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${sorted.length}`}</GhostButton>}
          {onMany && free.length > 1 && <GhostButton size="sm" className="rp-pop-more" onClick={() => onMany(free, !every)}>{every ? "Take these out" : `Pick all ${free.length}`}</GhostButton>}
        </div>
      ) : null}
    </>
  );
}

/** The ones picked, as small photos in a row, each taken out again with a press. */
export function PickedRow({ books, onTake, empty }: { books: any[]; onTake: (id: string) => void; empty: string }) {
  if (!books.length) return <p className="rp-hint">{empty}</p>;
  return (
    <ul className="rp-pop-picked" aria-label="Picked">
      {books.map((b) => <li key={b.id}><button type="button" onClick={() => onTake(b.id)} aria-label={`Take out ${b.title}`} title={b.title}><Photo src={productPhoto(b)} name={String(b.title || "")} size={52} /></button></li>)}
    </ul>
  );
}
