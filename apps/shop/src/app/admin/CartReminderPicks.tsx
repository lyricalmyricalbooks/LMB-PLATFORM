// When a reminder about a cart left at checkout goes, and what the last one offers: picks that sit inside a sentence, on
// Marketing › Bring people back and Settings › Emails. The server reads the same values (shared/cartReminders.ts).
import { useState } from "react";
import { cartOffer, cartWaitHours, type CartOffer, type CartReminderId, type CartReminderSettings } from "../../shared/cartReminders";
import { hoursWords } from "./emailMoments";
import { NumberPick, OfferPick, type OfferChoice } from "./OfferPick";

const WAITS: Record<CartReminderId, number[]> = { abandoned_cart: [1, 3, 6], abandoned_cart_step2: [24, 48], abandoned_cart_step3: [72, 120] };
const NAMES: Record<CartReminderId, string> = { abandoned_cart: "first", abandoned_cart_step2: "second", abandoned_cart_step3: "last" };
type Props = { id: CartReminderId; value: CartReminderSettings; onChange: (patch: CartReminderSettings) => void };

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

const OFFERS: OfferChoice[] = [
  { id: "none", label: "no offer", offer: null },
  { id: "5", label: "5% off", offer: { type: "percentage", value: 5 } },
  { id: "10", label: "10% off", offer: { type: "percentage", value: 10 } },
  { id: "freeship", label: "Free shipping", offer: { type: "freeship", value: 0 } },
];

/** What the last reminder gives them, or an amount of the owner's own. */
export const CartOfferPick = ({ value, onChange }: { value: CartOffer | null; onChange: (offer: CartOffer | null) => void }) =>
  <OfferPick label="What the last reminder offers" options={OFFERS} other="Another offer" ownStart={15} value={value} onChange={onChange} />;

/** Settings › Emails: when this reminder goes and who gets it. */
export function CartReminderWait({ id, value, onChange }: Props) {
  return (
    <>
      <p className="es-sentence">Goes <CartWaitPick key={id} id={id} value={value} onChange={onChange} /> after they leave{id === "abandoned_cart_step3" ? <>, with <CartOfferPick value={cartOffer(value)} onChange={(offer) => onChange({ offer })} /></> : null}.</p>
      <p className="es-who">Only people who filled in their email at checkout get it, and not once they've bought or emptied the cart.</p>
    </>
  );
}
