import { useState } from "react";
import { Check, Gift, Link2, ReceiptText, Users, type LucideIcon } from "lucide-react";
import { adminApi } from "../api";
import type { FirstWeekDoc } from "../firstWeek";
import { moveSteps, type MoveStep, type MoveStepId } from "../moveProgress";
import { friendlyError } from "../studio/friendlyError";
import { useShopWords } from "../shopWords";
import "./startHome.css";

const LOOK: Record<Exclude<MoveStepId, "move-books">, [LucideIcon, string]> = {
  "move-customers": [Users, "So you know who bought from you before. Nobody is emailed."],
  "move-giftcards": [Gift, "Cards people already hold keep working."],
  "move-orders": [ReceiptText, "Kept as history. They change no stock."],
  "move-links": [Link2, "So nothing old leads to a missing page."],
};

/** "The rest of your old shop" (27 December 2026): four parts, all optional, each brought over by the move's own page. */
export function StartRest({ doc, setDoc, products, onBring }: { doc: FirstWeekDoc; setDoc: (doc: FirstWeekDoc) => void; products: number; onBring: (step: MoveStep) => void }) {
  const w = useShopWords();
  const [saving, setSaving] = useState("");
  const [problem, setProblem] = useState("");
  const [none, setNone] = useState<string[]>([]);
  const had = async (id: MoveStepId) => {
    setSaving(id); setProblem("");
    const at = new Date().toISOString();
    try { await adminApi.updateFirstWeek({ done: { [id]: at } }); setNone((was) => [...was, id]); setDoc({ ...doc, done: { ...doc.done, [id]: at } }); }
    catch (e) { setProblem(friendlyError(e, "save that")); }
    finally { setSaving(""); }
  };
  return (
    <div className="rp-start-rest">
      <h1 className="rp-setup-h1">The rest of your old shop</h1>
      <p>Each part is optional, and your shop can open without them.</p>
      <ul>
        <li data-done=""><i aria-hidden="true"><Check size={22} strokeWidth={2.2} /></i><span><strong>{w(products === 1 ? "1 book" : `${products.toLocaleString("en")} books`)}</strong><small>Names, prices, photos and stock are here.</small></span></li>
        {moveSteps(doc).filter((s) => s.id !== "move-books").map((s) => {
          const [Icon, why] = LOOK[s.id as Exclude<MoveStepId, "move-books">];
          return s.done
            ? <li key={s.id} data-done=""><i aria-hidden="true"><Check size={22} strokeWidth={2.2} /></i><span><strong>{s.title}</strong><small>{none.includes(s.id) ? "You had none." : "Done."}</small></span></li>
            : (
              <li key={s.id} data-part={s.id}>
                <Icon size={24} strokeWidth={1.7} aria-hidden /><span><strong>{s.title}</strong><small>{why}</small></span>
                <button type="button" className="rp-start-quiet" disabled={!!saving} aria-label={`I had none: ${s.title}`} onClick={() => void had(s.id)}>I had none</button>
                <button type="button" className="rp-setup-pill" data-quiet="" aria-label={`Bring them: ${s.title}`} onClick={() => onBring(s)}>Bring them</button>
              </li>
            );
        })}
      </ul>
      {problem && <p role="alert" className="rp-stage-error">{problem}</p>}
    </div>
  );
}
