// Visibility › "We took this off your website": Colophon took the product down (the control room's Reports). It says
// why and what to do about it. It can still be edited, and goes back on sale when Colophon says so.
import { StatusBadge } from "./riso/components";
import type { TakenDown } from "../../shared/takenDown";
import { shopShortDay } from "./shopMoments";

export function TakenDownCard({ item }: { item: TakenDown }) {
  const day = shopShortDay(item.at);
  return (
    <div className="be-approval" data-state="declined" role="group" aria-label="We took this off your website">
      <div className="be-approval-head">
        <StatusBadge tone="danger">Taken down</StatusBadge>
        <strong>We took this off your website{day ? ` on ${day}` : ""}</strong>
      </div>
      {item.why && <p className="be-approval-reason"><span>Why:</span> {item.why}</p>}
      <p>You can still change it. Put right what's wrong, or tell us why it should stay, by answering our email or writing to us in Help. We'll look again and put it back.</p>
    </div>
  );
}
