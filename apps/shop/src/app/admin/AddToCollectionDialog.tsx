// Bulk bar › Add to collection (products round two, step 9): the ticked products go at the end of one collection, or of
// a new one named here. Shows how many will be added and how many are in it already before anything is saved.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { CATEGORIES } from "../features/site/constants";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField } from "./riso/components";
import { addToCollection, collectionProblem, newCollection, type ShopCollection } from "./collections";

const NEW = "__new";

export function AddToCollectionDialog({ books, onClose }: { books: any[]; onClose: () => void }) {
  const [list, setList] = useState<ShopCollection[] | null>(null);
  const [categories, setCategories] = useState<unknown[]>([...CATEGORIES]);
  const [pick, setPick] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    adminApi.getCollections().then((all) => { const l = all.filter((c) => !c.rules); setList(l); setPick(l[0]?.id || NEW); }).catch(() => { setList([]); setPick(NEW); });
    adminApi.getPublicSettings().then((s: any) => { if (Array.isArray(s?.design?.categories)) setCategories(s.design.categories); }).catch(() => {});
  }, []);

  const ids = books.map((b) => b.id);
  const target = list?.find((c) => c.id === pick);
  const already = target ? ids.filter((id) => target.productIds.includes(id)).length : 0;
  const adding = ids.length - already;
  const problem = pick === NEW && name.trim() ? collectionProblem({ id: "", name, slug: "" }, list || [], categories) : "";
  const ready = !!list && (pick === NEW ? !!name.trim() && !problem : adding > 0);

  const save = async () => {
    setSaving(true);
    try {
      let label = target?.name || name.trim();
      await adminApi.changeCollections((live) => {
        let next = live, id = pick;
        if (pick === NEW) {
          const made = newCollection(name, live, categories, `col-${crypto.randomUUID().slice(0, 8)}`);
          next = [...live, made]; id = made.id; label = made.name;
        }
        return addToCollection(next, id, ids).list;
      }, `Added ${ids.length} product${ids.length === 1 ? "" : "s"} to "${label}"`);
      toast.success(`Added to ${label}. Arrange them in Collections.`);
      onClose();
    } catch { toast.error("Couldn't add them. Check your connection and try again."); }
    finally { setSaving(false); }
  };

  const n = ids.length;
  return (
    <Dialog open onClose={onClose} title="Add to collection" appearance="light"
      description={`${n} product${n === 1 ? " goes" : "s go"} at the end of the collection. Their categories don't change.`}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={saving || !ready} onClick={() => void save()}>{saving ? "Adding…" : pick === NEW ? "Make it and add" : `Add ${adding || ""}`.trim()}</PrimaryButton>
      </>}>
      {!list ? <p className="rp-hint" role="status">Loading your collections…</p> : (
        <div className="bc-controls">
          <SelectField label="Collection" value={pick} onChange={(e) => setPick(e.target.value)}>
            {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value={NEW}>Other: a new collection</option>
          </SelectField>
          {pick === NEW && <TextField label="New collection's name" value={name} autoFocus maxLength={80} placeholder="Staff picks"
            onChange={(e) => setName(e.target.value)} error={problem || undefined} />}
          {target && <p className="bc-count" role="status" aria-live="polite">
            {adding ? `${adding} will be added` : "All of them are in it already"}{adding && already ? `, ${already} already in it` : ""}.
          </p>}
        </div>
      )}
    </Dialog>
  );
}
