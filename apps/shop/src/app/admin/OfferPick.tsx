// What a code gives, picked inside a sentence: the usual ones, or an amount of the owner's own. Used by the last cart
// reminder (CartReminderPicks.tsx) and the welcome offer (WelcomeOffer.tsx).
import { useState } from "react";
import type { CartOffer } from "../../shared/cartReminders";
import { MONEY_SIGN } from "./moneySign";
import { AmountInput } from "./riso/AmountInput";

/** A number typed inside a sentence: an empty or impossible one keeps the last good value. */
export function NumberPick({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <AmountInput className="es-pick" type="number" inputMode={step < 1 ? "decimal" : "numeric"} min={min} max={max} step={step} aria-label={label} value={text ?? String(value)}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() && n >= min && n <= max && (step < 1 || Number.isInteger(n))) onChange(n);
      }}
      onBlur={() => setText(null)} />
  );
}

export type OfferChoice = { id: string; label: string; offer: CartOffer | null };
const same = (a: CartOffer | null, b: CartOffer | null) => a?.type === b?.type && a?.value === b?.value;

/** `ownStart` is the amount "Another offer" opens on. */
export function OfferPick({ label, options, other, ownStart, value, onChange }: { label: string; options: OfferChoice[]; other: string; ownStart: number; value: CartOffer | null; onChange: (offer: CartOffer | null) => void }) {
  const listed = options.find((o) => same(o.offer, value));
  const [own, setOwn] = useState(!listed);
  const mine: CartOffer = value && value.type !== "freeship" ? value : { type: "percentage", value: ownStart };
  return (
    <>
      <select className="es-pick" aria-label={label} value={own || !listed ? "own" : listed.id} onChange={(e) => {
        const next = options.find((o) => o.id === e.target.value);
        setOwn(!next);
        onChange(next ? next.offer : mine);
      }}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        <option value="own">{other}</option>
      </select>
      {(own || !listed) && <> <NumberPick label="How much off" value={mine.value} min={mine.type === "percentage" ? 1 : 0.5} max={mine.type === "percentage" ? 100 : 10000} step={mine.type === "percentage" ? 1 : 0.5} onChange={(n) => onChange({ type: mine.type, value: n })} />{" "}
        <select className="es-pick" aria-label="Percent or money" value={mine.type} onChange={(e) => onChange({ type: e.target.value as CartOffer["type"], value: Math.min(mine.value, e.target.value === "percentage" ? 100 : 10000) })}>
          <option value="percentage">% off</option>
          <option value="fixed">{MONEY_SIGN} off</option>
        </select></>}
    </>
  );
}
