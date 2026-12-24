// When a reminder about a cart left at checkout goes, and what the last one offers: picks that sit inside a sentence, on
// Marketing › Bring people back and Settings › Emails. The server reads the same values (shared/cartReminders.ts).
import { useState } from "react";
import { cartOffer, cartWaitHours, type CartOffer, type CartReminderId, type CartReminderSettings } from "../../shared/cartReminders";
import { hoursWords } from "./emailMoments";
import { MONEY_SIGN } from "./moneySign";

const WAITS: Record<CartReminderId, number[]> = { abandoned_cart: [1, 3, 6], abandoned_cart_step2: [24, 48], abandoned_cart_step3: [72, 120] };
const NAMES: Record<CartReminderId, string> = { abandoned_cart: "first", abandoned_cart_step2: "second", abandoned_cart_step3: "last" };
type Props = { id: CartReminderId; value: CartReminderSettings; onChange: (patch: CartReminderSettings) => void };

/** A number typed inside a sentence: an empty or impossible one keeps the last good value. */
function NumberPick({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input className="es-pick" type="number" inputMode={step < 1 ? "decimal" : "numeric"} min={min} max={max} step={step} aria-label={label} value={text ?? String(value)}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() && n >= min && n <= max && (step < 1 || Number.isInteger(n))) onChange(n);
      }}
      onBlur={() => setText(null)} />
  );
}

/** "1 hour", "2 days", or a time of the owner's own: hours for the first reminder, days for the others. */
export function CartWaitPick({ id, value, onChange }: Props) {
  const hours = cartWaitHours(id, value), unit = id === "abandoned_cart" ? 1 : 24;
  const [own, setOwn] = useState(!WAITS[id].includes(hours));
  return (
    <>
      <select className="es-pick" aria-label={`How long before the ${NAMES[id]} reminder`} value={own ? "own" : hours} onChange={(e) => { setOwn(e.target.value === "own"); if (e.target.value !== "own") onChange({ waitHours: Number(e.target.value) }); }}>
        {WAITS[id].map((h) => <option key={h} value={h}>{hoursWords(h)}</option>)}
        <option value="own">Another time</option>
      </select>
      {own && <> <NumberPick label={unit === 1 ? "Hours, 1 to 23" : "Days, 1 to 6"} value={Math.max(1, Math.round(hours / unit))} min={1} max={unit === 1 ? 23 : 6} onChange={(n) => onChange({ waitHours: n * unit })} /> {hoursWords(hours).split(" ")[1]}</>}
    </>
  );
}

const OFFERS: { id: string; label: string; offer: CartOffer | null }[] = [
  { id: "none", label: "no offer", offer: null },
  { id: "5", label: "5% off", offer: { type: "percentage", value: 5 } },
  { id: "10", label: "10% off", offer: { type: "percentage", value: 10 } },
  { id: "freeship", label: "Free shipping", offer: { type: "freeship", value: 0 } },
];
const same = (a: CartOffer | null, b: CartOffer | null) => a?.type === b?.type && a?.value === b?.value;

/** What the last reminder gives them, or an amount of the owner's own. */
export function CartOfferPick({ value, onChange }: { value: CartOffer | null; onChange: (offer: CartOffer | null) => void }) {
  const listed = OFFERS.find((o) => same(o.offer, value));
  const [own, setOwn] = useState(!listed);
  const mine: CartOffer = value && value.type !== "freeship" ? value : { type: "percentage", value: 15 };
  return (
    <>
      <select className="es-pick" aria-label="What the last reminder offers" value={own ? "own" : listed!.id} onChange={(e) => {
        const next = OFFERS.find((o) => o.id === e.target.value);
        setOwn(!next);
        onChange(next ? next.offer : mine);
      }}>
        {OFFERS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        <option value="own">Another offer</option>
      </select>
      {own && <> <NumberPick label="How much off" value={mine.value} min={mine.type === "percentage" ? 1 : 0.5} max={mine.type === "percentage" ? 100 : 10000} step={mine.type === "percentage" ? 1 : 0.5} onChange={(n) => onChange({ type: mine.type, value: n })} />{" "}
        <select className="es-pick" aria-label="Percent or money" value={mine.type} onChange={(e) => onChange({ type: e.target.value as CartOffer["type"], value: Math.min(mine.value, e.target.value === "percentage" ? 100 : 10000) })}>
          <option value="percentage">% off</option>
          <option value="fixed">{MONEY_SIGN} off</option>
        </select></>}
    </>
  );
}

/** Settings › Emails: when this reminder goes and who gets it. */
export function CartReminderWait({ id, value, onChange }: Props) {
  return (
    <>
      <p className="es-sentence">Goes <CartWaitPick key={id} id={id} value={value} onChange={onChange} /> after they leave{id === "abandoned_cart_step3" ? <>, with <CartOfferPick value={cartOffer(value)} onChange={(offer) => onChange({ offer })} /></> : null}.</p>
      <p className="es-who">Only people who filled in their email at checkout get it, and not once they've bought or emptied the cart.</p>
    </>
  );
}
