// Pick products from a list: a search and ticks, for a collection, an ad or a checkout question.
import { useState } from "react";
import { Dialog, PrimaryButton, SearchField, SecondaryButton } from "./riso/components";
import { useShopWords } from "./shopWords";
import "./collections.css";

export const photoOf = (b: any): string => b?.photoUrl || b?.photos?.[0]?.url || "";

export function ProductPicker({ books, chosen, onClose, onAdd, description = "Tick the ones to add. They go at the end; drag them into place after.", most, notHere, appearance = "light" }: {
  books: any[]; chosen: string[]; onClose: () => void; onAdd: (ids: string[]) => void; description?: string; appearance?: "light" | null;
  /** The most that can be in it, already chosen ones included. */ most?: number;
  /** Why a product can't be picked, or "". */ notHere?: (id: string) => string;
}) {
  const w = useShopWords();
  const [q, setQ] = useState("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const already = new Set(chosen);
  const full = !!most && chosen.length + ticked.size >= most;
  const shown = books.filter((b) => !q.trim() || `${b.title || ""} ${(b.categories || []).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 200);
  const tick = (id: string, on: boolean) => setTicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  return (
    <Dialog open onClose={onClose} title={w("Add books")} appearance={appearance ?? undefined} description={description}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={!ticked.size} onClick={() => onAdd([...ticked])}>{ticked.size ? `Add ${ticked.size}` : "Add"}</PrimaryButton>
      </>}>
      <SearchField label={w("Find a book")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={w("Search your books")} />
      <ul className="col-pick">
        {shown.map((b) => {
          const why = already.has(b.id) ? "Already in it" : notHere?.(b.id) || "";
          return (
            <li key={b.id}>
              <label className="col-pick-row" data-off={!!why || undefined}>
                <input type="checkbox" checked={already.has(b.id) || ticked.has(b.id)} disabled={!!why || (full && !ticked.has(b.id))} onChange={(e) => tick(b.id, e.target.checked)} />
                {photoOf(b) ? <img src={photoOf(b)} alt="" width={28} height={36} loading="lazy" decoding="async" className="col-item-photo" /> : <span className="col-item-photo col-art-blank" />}
                <span className="col-item-who"><span className="col-item-title">{b.title || "Untitled"}</span>{why && <span className="col-sub">{why}</span>}</span>
              </label>
            </li>
          );
        })}
        {shown.length === 0 && <li className="rp-hint">{w("No books match.")}</li>}
      </ul>
      {full && <p className="rp-hint" role="status">That's the most one can hold, {most}.</p>}
    </Dialog>
  );
}
