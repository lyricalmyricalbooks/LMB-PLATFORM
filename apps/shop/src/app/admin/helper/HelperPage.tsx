import { useEffect, useState } from "react";
import { useShopWords } from "../shopWords";
import { shopHelperApi, type ShopHelperStatus } from "../shopHelper";
import { HelperChat, SKILLS, type Skill } from "./HelperChat";
import type { ProductCard } from "./chat";
import { PastChanges } from "./changes";

const amount = (cents: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);

/** The Helper tab: the chat, with what it can do, past changes and this month's cost beside it. */
export function HelperPage({ onOpenDraft, onOpenTab }: { onOpenDraft: (card: ProductCard) => void; onOpenTab: (tab: string) => void }) {
  const w = useShopWords();
  const [past, setPast] = useState(false);
  const [start, setStart] = useState<{ skill: Skill; at: number }>();
  const [status, setStatus] = useState<ShopHelperStatus | null>(null);
  useEffect(() => {
    let current = true;
    // The cost box is left out if this can't be read; the chat says what is wrong when something is asked.
    shopHelperApi.call().then((s) => { if (current) setStatus(s); }, () => {});
    return () => { current = false; };
  }, []);
  return (
    <div className="hp-page">
      <section className="hp-panel" aria-label="Chat with the helper"><HelperChat start={start} onOpenDraft={onOpenDraft} onOpenTab={onOpenTab} /></section>
      <aside className="hp-side" aria-label="Things the helper can do">
        <h2>Things I can do</h2>
        <ul className="hp-skills">
          {SKILLS.map((s) => <li key={s.label}><button type="button" onClick={() => setStart({ skill: s, at: Date.now() })}><span><s.icon size={18} aria-hidden /></span>{w(s.label)}</button></li>)}
        </ul>
        <button type="button" className="rp-home-link hp-past" onClick={() => setPast(true)}>Past changes</button>
        {status && status.limitCents > 0 && (
          <div className="hp-limit">
            <strong>{amount(status.usedCents, status.currency)} of {amount(status.limitCents, status.currency)}</strong>
            <span>used this month</span>
            <progress value={status.usedCents} max={status.limitCents} aria-label="Helper use this month" />
          </div>
        )}
      </aside>
      <PastChanges open={past} onClose={() => setPast(false)} />
    </div>
  );
}
