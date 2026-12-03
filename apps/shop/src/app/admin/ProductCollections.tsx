// The product editor's Collections chips (products round two, step 9): which of the shop's collections this product is
// in. A tap puts it in or takes it out straight away (like a new category), added at the end of the collection.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { collectionsOfProduct, setProductCollections, type ShopCollection } from "./collections";
import { useShopWords } from "./shopWords";

export function ProductCollections({ productId }: { productId: string | null | undefined }) {
  const w = useShopWords();
  const [list, setList] = useState<ShopCollection[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Self-filling collections (step 10) choose their own products, so only hand-picked ones are offered here.
  useEffect(() => { adminApi.getCollections().then((l) => setList(l.filter((c) => !c.rules))).catch(() => setList([])); }, []);
  if (!list) return null;

  const mine = new Set(productId ? collectionsOfProduct(list, productId).map((c) => c.id) : []);
  const flip = async (col: ShopCollection) => {
    if (!productId) return;
    const want = mine.has(col.id) ? [...mine].filter((id) => id !== col.id) : [...mine, col.id];
    setBusy(col.id);
    try {
      setList((await adminApi.changeCollections((live) => setProductCollections(live, productId, want), `${mine.has(col.id) ? "Took a product out of" : "Added a product to"} "${col.name}"`)).filter((c) => !c.rules));
    } catch { toast.error("Couldn't change the collection. Check your connection and try again."); }
    finally { setBusy(null); }
  };

  return (
    <div className="be-tags">
      <span className="be-label-xs">Collections</span>
      {list.length === 0 ? (
        <p className="be-category-help">{w("No collections yet. Make one in Books › Collections to group books for a page of their own.")}</p>
      ) : !productId ? (
        <p className="be-category-help">Save this first, then pick its collections here.</p>
      ) : (
        <div className="be-chips" role="group" aria-label="Collections">
          {list.map((c) => {
            const on = mine.has(c.id);
            return <button key={c.id} type="button" aria-pressed={on} disabled={busy === c.id} className={`be-chip ${on ? "is-on" : ""}`} onClick={() => void flip(c)}>{on ? "✓ " : ""}{c.name}</button>;
          })}
        </div>
      )}
    </div>
  );
}
