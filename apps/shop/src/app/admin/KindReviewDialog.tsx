// Sorting out the products you already have (products round two, step 5, 3 December 2026): every product saved before
// product kinds existed, or still following its suggestion, gets its suggested kind in one table. The owner changes any
// that are wrong and confirms them all at once. Books aren't listed: they follow their format on their own.
import { useMemo, useState } from "react";
import { Dialog, PrimaryButton, SecondaryButton } from "./riso/components";
import { KindPicker, effectiveKind, useKinds } from "./ProductKindField";
import { cleanStandardKind, kindLeaf, type StandardKind } from "../../shared/productKinds";
import { isBookKind, productKind } from "../../shared/productOptions";
import { isGiftCardProduct } from "./productExtras";
import { isExampleProduct } from "./exampleProducts";

/** Products whose kind the owner hasn't confirmed: no kind saved, or one still following the suggestion. */
export function kindsToCheck(books: any[]): any[] {
  return books.filter((b) => {
    if (isExampleProduct(b) || isGiftCardProduct(b) || isBookKind(productKind(b))) return false;
    const saved = cleanStandardKind(b?.standardKind);
    return !saved || saved.auto === true;
  });
}

export function KindReviewDialog({ books, onClose, onSave }: {
  books: any[]; onClose: () => void;
  onSave: (changes: { id: string; patch: Record<string, any> }[]) => Promise<void>;
}) {
  const index = useKinds();
  const [picked, setPicked] = useState<Record<string, StandardKind>>({});
  const [changing, setChanging] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const rows = useMemo(() => books.map((b) => ({ book: b, kind: picked[b.id] ?? effectiveKind(b, index) })), [books, picked, index]);
  const changed = Object.keys(picked).length;

  const confirm = async () => {
    setSaving(true);
    try { await onSave(rows.map(({ book, kind }) => ({ id: book.id, patch: { standardKind: { id: kind.id, path: kind.path } } }))); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onClose={onClose} title="Check your product kinds" size="lg" appearance="light"
      description="We suggested a kind for each product from its type and name. Change any that are wrong, then confirm them all."
      footer={<>
        <SecondaryButton onClick={onClose}>Not now</SecondaryButton>
        <PrimaryButton onClick={confirm} disabled={saving || !index || !rows.length}>
          {saving ? "Saving…" : `Confirm ${rows.length} kind${rows.length === 1 ? "" : "s"}`}
        </PrimaryButton>
      </>}>
      {!index ? (
        <p className="rp-hint" role="status">Loading the list of kinds…</p>
      ) : (
        <>
          <p className="kr-count" role="status">{rows.length} product{rows.length === 1 ? "" : "s"}{changed ? ` · ${changed} changed by you` : ""}</p>
          <ul className="kr-list" aria-label="Products and their kinds">
            {rows.map(({ book, kind }) => {
              const photo = book.photoUrl || book.photos?.[0]?.url;
              const parents = kind.path.split(" > ").slice(0, -1).join(" › ");
              return (
                <li key={book.id} className="kr-row" data-changed={picked[book.id] ? "" : undefined}>
                  <span className="kr-product">
                    {photo ? <img src={photo} alt="" width={40} height={40} loading="lazy" decoding="async" className="kr-photo" /> : <span className="kr-photo" aria-hidden />}
                    <span className="kr-title">{book.title || "Untitled"}</span>
                  </span>
                  <span className="kr-kind">
                    <strong>{kindLeaf(kind)}</strong>
                    {parents && <span className="kr-path">{parents}</span>}
                  </span>
                  <SecondaryButton size="sm" onClick={() => setChanging(book)} aria-label={`Change the kind of ${book.title || "Untitled"}`}>Change</SecondaryButton>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {changing && index && (
        <KindPicker open index={index} current={picked[changing.id] ?? effectiveKind(changing, index)}
          suggestion={picked[changing.id] ? effectiveKind(changing, index) : null} name={String(changing.title || "")}
          onClose={() => setChanging(null)}
          onPick={(k) => {
            setPicked((p) => { const next = { ...p }; if (k) next[changing.id] = k; else delete next[changing.id]; return next; });
            setChanging(null);
          }} />
      )}
    </Dialog>
  );
}
