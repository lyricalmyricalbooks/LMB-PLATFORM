// Marketing › Bring people back › Left in the cart: the three reminders on a line in time, and the one picked as it arrives.
import { useState, type ReactNode } from "react";
import { CART_REMINDERS, type CartReminderId, type CartReminderSettings } from "../../shared/cartReminders";
import type { Choices } from "./BringBack";
import { CartOfferPick, CartWaitPick } from "./CartReminderPicks";
import { SecondaryButton } from "./riso/components";

const TITLES: Record<CartReminderId, string> = { abandoned_cart: "First reminder", abandoned_cart_step2: "Second reminder", abandoned_cart_step3: "Last reminder" };

/** The first reminder that would go before the one it follows, with what to say about it. */
export function cartOrderProblem(draft: Choices): { id: CartReminderId; text: string } | null {
  const on = CART_REMINDERS.filter((r) => draft[r.id].enabled);
  const late = on.find((r, i) => i > 0 && draft[r.id].waitHours <= draft[on[i - 1].id].waitHours);
  return late ? { id: late.id, text: `Pick a later time than the ${TITLES[on[on.indexOf(late) - 1].id].toLowerCase()}.` } : null;
}

type Props = {
  draft: Choices;
  saved: Choices;
  figures?: { sent: number; bought: number }[];
  testing: string;
  onChange: (id: CartReminderId, patch: CartReminderSettings) => void;
  preview: (id: CartReminderId, title: string) => ReactNode;
  onWords: (id: CartReminderId) => void;
  onTest: (id: CartReminderId) => void;
};

export function CartReminders({ draft, saved, figures, testing, onChange, preview, onWords, onTest }: Props) {
  const [shown, setShown] = useState<CartReminderId>("abandoned_cart");
  const problem = cartOrderProblem(draft);
  return (
    <div className="bb-cart">
      <section className="bb-steps" aria-label="When each reminder goes">
        <header><b>Ann leaves with a full cart</b><span>She has filled in her email at checkout.</span></header>
        <ol>
          {CART_REMINDERS.map(({ id, step }) => {
            const on = draft[id].enabled, done = figures?.[step - 1];
            return (
              <li key={id} data-on={on ? "" : undefined} data-shown={id === shown ? "" : undefined}>
                <div>
                  <button type="button" className="bb-open" aria-pressed={id === shown} onClick={() => setShown(id)}>{TITLES[id]}</button>
                  <p><CartWaitPick id={id} value={draft[id]} onChange={(patch) => { setShown(id); onChange(id, patch); }} /> {id === "abandoned_cart_step3" ? <>after, with <CartOfferPick value={draft[id].offer ?? null} onChange={(offer) => { setShown(id); onChange(id, { offer }); }} /></> : "after they leave"}</p>
                  {problem?.id === id ? <em role="alert">{problem.text}</em> : done && (done.sent > 0 || saved[id].enabled) ? <em>{done.sent ? `${done.sent} sent, ${done.bought} bought` : "None sent yet"}</em> : null}
                </div>
                <button type="button" role="switch" className="es-switch" aria-checked={on} aria-label={`Send the ${TITLES[id].toLowerCase()}`} onClick={() => { setShown(id); onChange(id, { enabled: !on }); }} />
              </li>
            );
          })}
        </ol>
        <footer>They stop the moment Ann buys, empties the cart or unsubscribes.</footer>
      </section>
      <section className="bb-card" aria-label={`Preview of the ${TITLES[shown].toLowerCase()}`}>
        <div className="bb-card-top">
          <h2>{TITLES[shown]}</h2>
          <SecondaryButton onClick={() => onWords(shown)}>Change the words</SecondaryButton>
          <SecondaryButton onClick={() => onTest(shown)} disabled={!!testing}>{testing === shown ? "Sending…" : "Send me a test"}</SecondaryButton>
        </div>
        {preview(shown, TITLES[shown])}
      </section>
    </div>
  );
}
