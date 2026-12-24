// Pick products to add to a list: a collection's, or the ones a checkout question is asked for. Each shows its photo and
// price, and the ones picked line up at the side (24 December 2026).
import { useMemo, useState } from "react";
import { PickedRow, priceNote, ProductPicks } from "./ProductPicks";
import { Dialog, PrimaryButton, SecondaryButton } from "./riso/components";
import { FootSum, Pan } from "./riso/popup";
import { useShopWords } from "./shopWords";

export function ProductPicker({ books, chosen, onClose, onAdd, description = "They go at the end; drag them into place after.", appearance = "light" }: {
  books: any[]; chosen: string[]; onClose: () => void; onAdd: (ids: string[]) => void; description?: string; appearance?: "light" | null;
}) {
  const w = useShopWords();
  const [picked, setPicked] = useState<string[]>([]);
  const already = useMemo(() => new Set(chosen), [chosen]);
  const flip = (id: string) => setPicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  const inOrder = picked.map((id) => books.find((b) => b.id === id)).filter(Boolean);
  return (
    <Dialog open onClose={onClose} title={w("Add books")} size="lg" appearance={appearance ?? undefined} description={description} unsaved={picked.length > 0}
      footerStart={<FootSum title={picked.length ? `${picked.length} picked` : "Nothing picked yet"}>{chosen.length ? `${chosen.length} already there` : undefined}</FootSum>}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={!picked.length} onClick={() => onAdd(picked)}>{picked.length ? `Add ${picked.length}` : "Add"}</PrimaryButton>
      </>}>
      <div className="rp-pop">
        <Pan>
          <ProductPicks books={books} tick where="in it" inIt={(id) => (picked.includes(id) ? 1 : 0)} locked={(id) => already.has(id)} onPick={(b) => flip(b.id)}
            note={priceNote} onMany={(list, on) => setPicked((all) => (on ? [...new Set([...all, ...list.map((b) => b.id)])] : all.filter((id) => !list.some((b) => b.id === id))))} />
        </Pan>
        {picked.length > 0 && <Pan title="In this order"><PickedRow books={inOrder} onTake={flip} empty="" /></Pan>}
      </div>
    </Dialog>
  );
}
