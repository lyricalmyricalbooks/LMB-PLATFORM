// The product list in a stockroom print pop-up (Hang tags, Tally sheet): each product with its photo, ticked or not, found
// by name, and quick picks: all of them, only what is in stock, or none.
import { useState, type ReactNode } from "react";

import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import { Checkbox, GhostButton, SearchField } from "../riso/components";
import { useShopWords } from "../shopWords";

type Row = Record<string, any>;

export function PickList({ books, picked, onChange, extra, left }: { books: Row[]; picked: Record<string, boolean>; onChange: (next: Record<string, boolean>) => void; /** Beside each name ("Packed"). */ extra?: (b: Row) => ReactNode;
  /** How many are left, when it is counted. */ left?: (id: string) => number | null }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const [find, setFind] = useState("");
  const typed = find.trim().toLowerCase();
  const shown = typed ? books.filter((b) => String(b.title || "").toLowerCase().includes(typed)) : books;
  const on = books.filter((b) => picked[b.id]).length;
  const only = (test: (b: Row) => boolean) => onChange(Object.fromEntries(books.map((b) => [b.id, test(b)])));
  const counted = !!left && books.some((b) => left(b.id) === 0);
  return (
    <div className="sr-pick">
      {books.length > 8 && <div className="sr-pick-find"><SearchField label={w("Find a product")} placeholder="Type part of the name" value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)} /></div>}
      <div className="sr-pick-all">
        <Checkbox label={w("All books")} checked={on === books.length} onChange={(e) => only(() => e.target.checked)} />
        {counted && <GhostButton size="sm" onClick={() => only((b) => left(b.id) !== 0)}>Only in stock</GhostButton>}
        <span>{on} of {books.length}</span>
      </div>
      <ul>{shown.map((b) => {
        const n = left?.(b.id);
        return (
          <li key={b.id} data-on={!!picked[b.id] || undefined}>
            <Photo src={photoOf({ id: b.id, title: String(b.title || "") })} name={String(b.title || "")} size={40} />
            <div className="sr-pick-name"><Checkbox label={String(b.title || "Untitled")} checked={!!picked[b.id]} onChange={(e) => onChange({ ...picked, [b.id]: e.target.checked })} />{n != null && <small>{n} left</small>}</div>
            {extra?.(b)}
          </li>
        );
      })}</ul>
      {!shown.length && <p className="rp-hint sr-pick-find">Nothing here matches “{find.trim()}”.</p>}
    </div>
  );
}

/** How many of each product the stockroom has now; null when it isn't counted. */
export const leftOf = (states: Record<string, Record<string, unknown>>) => (id: string): number | null => { const n = states[id]?.stock; return n == null || !Number.isFinite(Number(n)) ? null : Number(n); };
