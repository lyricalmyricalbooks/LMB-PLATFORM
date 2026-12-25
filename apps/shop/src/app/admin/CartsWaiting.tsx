// Marketing › Bring people back › Left in the cart: what is sitting in carts this week and what the reminders brought
// back, with everyone who left one a press away. The server works both out (functions/cartsWaiting.js).
import { useState } from "react";
import { Mail } from "lucide-react";
import { MONEY_SIGN } from "./moneySign";
import { usePhotoFinder } from "./productPhotos";
import { Board, BoardTile, Photo, PhotoStack } from "./riso/board";
import { Drawer, SecondaryButton } from "./riso/components";
import "./bringBack.css";

export type WaitingCart = {
  id: string; email: string; name: string; leftAt: string; valueMinor: number; sent: number;
  items: Array<{ id: string; title: string; quantity: number; price: number; photo: string }>;
  next: { step: number; at: string } | null; why?: "no_email" | "had_theirs" | "no_address";
};
export type WonBack = { orders: number; soldMinor: number };

const HOUR = 3_600_000;
const money = (minor: number) => `${MONEY_SIGN}${Math.round(minor / 100).toLocaleString("en-US")}`;
const span = (ms: number) => { const h = Math.max(1, Math.round(ms / HOUR)); if (h < 48) return `${h} ${h === 1 ? "hour" : "hours"}`; return `${Math.round(h / 24)} days`; };
const STEP = ["", "First reminder", "Second reminder", "Last reminder"];

/** What happens next with one cart, in a few words. */
export function cartNext(c: Pick<WaitingCart, "next" | "why" | "sent">, now = Date.now()): string {
  if (c.next) { const wait = Date.parse(c.next.at) - now; return `${STEP[c.next.step] || "Reminder"} ${wait <= 0.75 * HOUR ? "goes within the hour" : `goes in ${span(wait)}`}`; }
  if (c.why === "no_email") return "Asked for no emails";
  if (c.why === "had_theirs") return "Had reminders about an earlier cart";
  if (c.why === "no_address") return "Waits for your postal address";
  return c.sent ? `${c.sent} ${c.sent === 1 ? "reminder" : "reminders"} sent, no more to come` : "No reminder to come";
}
const contents = (c: WaitingCart) => c.items.map((i) => (i.quantity > 1 ? `${i.quantity} × ${i.title}` : i.title)).join(", ");

export function CartsWaiting({ waiting, won, now = Date.now() }: { waiting: WaitingCart[]; won: WonBack; now?: number }) {
  const [open, setOpen] = useState(false);
  const photoOf = usePhotoFinder();
  if (!waiting.length && !won.orders) return null;
  const pics = (c: WaitingCart) => c.items.map((i) => ({ src: i.photo || photoOf({ id: i.id }), name: i.title }));
  const total = waiting.reduce((sum, c) => sum + c.valueMinor, 0);
  const soon = waiting.filter((c) => c.next).sort((a, b) => a.next!.at.localeCompare(b.next!.at))[0];
  return (
    <>
      <Board label="Carts" wide>
        <BoardTile title="Left in carts this week" tone="lilac" className="bb-waiting" media={waiting.length ? waiting.flatMap(pics).filter((p) => p.src).slice(0, 2).map((p, i) => <Photo key={i} {...p} />) : undefined}>
          {waiting.length ? (<>
            <p className="rp-btile-big">{money(total)}</p>
            <p className="rp-btile-line">{waiting.length} {waiting.length === 1 ? "person" : "people"}. {soon ? `${cartNext(soon, now)}.` : "No reminders are due."}</p>
            <div className="rp-btile-foot"><SecondaryButton onClick={() => setOpen(true)}>See what they left</SecondaryButton></div>
          </>) : <p className="rp-btile-line">Nobody has left a full cart this week.</p>}
        </BoardTile>
        <BoardTile title="Brought back" aside="Last 90 days" tone="mint" phone>
          <p className="rp-btile-big">{won.soldMinor ? money(won.soldMinor) : won.orders}</p>
          <p className="rp-btile-note">{won.soldMinor ? `${won.orders} ${won.orders === 1 ? "order" : "orders"} soon after a reminder` : won.orders ? `${won.orders === 1 ? "order" : "orders"} soon after a reminder` : "Orders that follow a reminder count here."}</p>
        </BoardTile>
      </Board>
      {open && (
        <Drawer open onClose={() => setOpen(false)} title="Left in carts this week" description={`${money(total)} from ${waiting.length} ${waiting.length === 1 ? "person" : "people"} who filled in their email and didn't buy.`}>
          <ul className="bb-carts">
            {waiting.map((c) => (
              <li key={c.id}>
                <div className="bb-carts-top"><span><strong>{c.name || c.email}</strong>{c.name ? <small>{c.email}</small> : null}</span><b>{money(c.valueMinor)}</b></div>
                <div className="bb-carts-items"><PhotoStack size={44} items={pics(c)} /><span>{contents(c)}</span></div>
                <div className="bb-carts-foot"><span>Left {span(now - Date.parse(c.leftAt))} ago<br />{cartNext(c, now)}</span>
                  {c.why !== "no_email" ? <a className="rp-btn rp-btn-secondary rp-btn-sm" href={`mailto:${encodeURIComponent(c.email)}`} aria-label={`Email ${c.name || c.email}`}><Mail size={15} aria-hidden /> Email</a> : null}</div>
              </li>
            ))}
          </ul>
        </Drawer>
      )}
    </>
  );
}
