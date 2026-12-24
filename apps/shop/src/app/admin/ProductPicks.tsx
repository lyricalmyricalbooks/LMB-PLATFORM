// Products to tap, each with its photo, found by typing part of the name (24 December 2026). Used wherever a window adds
// products to something: an order to pay, a members' box.
import { useMemo, useState, type ReactNode } from "react";
import { productPhoto } from "./productPhoto";
import { Photo } from "./riso/board";
import { GhostButton, SearchField } from "./riso/components";
import { useShopWords } from "./shopWords";

/** Products shown before anything is typed. */
const FIRST = 9;

export function ProductPicks({ books, inIt, note, onPick, where }: {
  books: any[]; /** How many are in it so far, by product id. */ inIt: (id: string) => number; note?: (book: any) => ReactNode; onPick: (book: any) => void;
  /** Said after the count: "in this order". */ where: string;
}) {
  const w = useShopWords();
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...books].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""))), [books]);
  const typed = find.trim().toLowerCase();
  const found = typed ? sorted.filter((b) => String(b.title || "").toLowerCase().includes(typed)).slice(0, 12) : all ? sorted : sorted.slice(0, FIRST);
  const pick = (book: any) => { onPick(book); setFind(""); };
  return (
    <>
      <SearchField label={w("Find a product")} placeholder="Type part of the name" value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (typed && found[0]) pick(found[0]); } }} />
      {found.length ? (
        <ul className="rp-pop-picks" aria-label={typed ? "Found" : w("Products")}>
          {found.map((b) => {
            const n = inIt(b.id);
            return (
              <li key={b.id}><button type="button" aria-pressed={n > 0} onClick={() => pick(b)} aria-label={`Add ${b.title}${n ? `, ${n} ${where}` : ""}`}>
                <Photo src={productPhoto(b)} name={String(b.title || "")} />
                <span>{b.title}</span>
                {note && <small>{note(b)}</small>}
                {n > 0 && <b aria-hidden="true">{n}</b>}
              </button></li>
            );
          })}
        </ul>
      ) : <p className="rp-hint">{typed ? `Nothing here matches “${find.trim()}”.` : w("There are no products to sell yet.")}</p>}
      {!typed && sorted.length > FIRST && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${sorted.length}`}</GhostButton>}
    </>
  );
}
