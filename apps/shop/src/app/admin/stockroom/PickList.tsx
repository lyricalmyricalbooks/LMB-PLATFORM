// The product list in a stockroom print pop-up (Hang tags, Tally sheet): each product with its photo, ticked or not, and
// one tick for them all.
import type { ReactNode } from "react";

import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import { Checkbox } from "../riso/components";
import { useShopWords } from "../shopWords";

type Row = Record<string, any>;

export function PickList({ books, picked, onChange, extra }: { books: Row[]; picked: Record<string, boolean>; onChange: (next: Record<string, boolean>) => void; /** Beside each name ("Packed"). */ extra?: (b: Row) => ReactNode }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const on = books.filter((b) => picked[b.id]).length;
  return (
    <div className="sr-pick">
      <div className="sr-pick-all">
        <Checkbox label={w("All books")} checked={on === books.length} onChange={(e) => onChange(Object.fromEntries(books.map((b) => [b.id, e.target.checked])))} />
        <span>{on} of {books.length}</span>
      </div>
      <ul>{books.map((b) => (
        <li key={b.id} data-on={!!picked[b.id] || undefined}>
          <Photo src={photoOf({ id: b.id, title: String(b.title || "") })} name={String(b.title || "")} size={40} />
          <Checkbox label={String(b.title || "Untitled")} checked={!!picked[b.id]} onChange={(e) => onChange({ ...picked, [b.id]: e.target.checked })} />
          {extra?.(b)}
        </li>
      ))}</ul>
    </div>
  );
}
