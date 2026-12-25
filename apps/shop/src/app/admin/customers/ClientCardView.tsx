import type { ReactNode } from "react";
import { cardText, moneyText, timeText } from "../bookingsView";
import { ClientFormFacts } from "../clientForm";
import type { clientCard } from "../customerInsights";
import { SHOP_CURRENCY } from "../moneySign";
import { PrimaryButton } from "../riso/components";
import { dayOf } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import "../clientCard.css";

const ZONE = shopTimeZone();
/** "Fri, Nov 21", with the year when it isn't this year's, in the shop's own time zone. */
export const bookingDay = (iso: string) => {
  const day = dayOf(Date.parse(iso), ZONE);
  const sameYear = day.slice(0, 4) === dayOf(Date.now(), ZONE).slice(0, 4);
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};

/**
 * The client card (services plan, phase 5): visits, what they spent on bookings, missed visits and the next one, then
 * the phone, saved card, packs left and their latest answers, with Book again (the last service and person).
 */
export function ClientCardView({ card, phone, email, again, bookFirst }: { card: ReturnType<typeof clientCard>; phone: string; email: string; again?: () => void; bookFirst?: () => void }) {
  const currency = card.currency || SHOP_CURRENCY;
  const tile = (label: string, value: ReactNode, foot: ReactNode, flag?: "next" | "warn") => (
    <div className="cc-tile" data-next={flag === "next" || undefined} data-warn={flag === "warn" || undefined}>
      <p className="cc-kicker">{label}</p><p className="cc-value">{value}</p><p className="cc-foot">{foot}</p>
    </div>
  );
  return (
    <section className="cc" aria-label="Client card">
      <div className="cc-tiles">
        {tile("Visits", card.visits, card.lastVisit ? `Last ${bookingDay(card.lastVisit)}` : "None yet")}
        {tile("Spent", moneyText(card.spentMinor, currency), "On bookings, after refunds")}
        {tile("No-shows", card.noShows, card.cancelled ? `${card.cancelled} cancelled` : "None cancelled", card.noShows ? "warn" : undefined)}
        {tile("Next visit", card.next ? bookingDay(card.next.start) : "Not booked",
          card.next ? `${timeText(card.next.start, ZONE)} · ${card.next.serviceName}${card.next.staffName ? ` with ${card.next.staffName}` : ""}` : "Nothing coming up", "next")}
      </div>
      <dl className="cc-facts">
        <dt>Phone</dt><dd>{phone || "Not given"}</dd>
        <ClientFormFacts email={email} />
        <dt>Saved card</dt><dd>{card.card ? cardText(card.card) : "None"}</dd>
        <dt>Packs left</dt><dd>{card.packs.length
          ? card.packs.map((p) => `${p.serviceName}: ${p.left} of ${p.visits} visits${p.expiresOn ? `, until ${bookingDay(`${p.expiresOn}T12:00:00Z`)}` : ""}`).join(" · ")
          : "None"}</dd>
        {card.answers && <>
          <dt>Their answers</dt>
          <dd>
            <span className="cc-answer-when">{card.answers.serviceName} · {bookingDay(card.answers.start)}</span>
            {card.answers.list.map((a) => <span key={a.label} className="cc-answer"><strong>{/[?:.!]$/.test(a.label.trim()) ? a.label.trim() : `${a.label.trim()}:`}</strong> {a.answer}</span>)}
          </dd>
        </>}
      </dl>
      {(again || bookFirst) && (
        <div className="cc-actions">
          <PrimaryButton onClick={again || bookFirst}>{again ? "Book again" : "Book a visit"}</PrimaryButton>
        </div>
      )}
    </section>
  );
}
