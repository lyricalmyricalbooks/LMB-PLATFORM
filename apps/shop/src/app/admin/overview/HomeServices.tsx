// Home for a services shop (Home redesign, 22 December 2026, the same shape as HomeToday): today's appointments and the
// week's bars beside the To do list, then what today brought in and who is next after today. The greeting (HomeHead) names who is next. Bookings
// are followed live (bookingsApi), so a booking made on the website shows here without a refresh.
import { useEffect, useState, type ReactNode } from "react";
import { StatusBadge } from "../riso/components";
import { Bars } from "../riso/board";
import { bookingsAdmin, followBookings, type Booking, type Waiting } from "../bookingsApi";
import { cardText, dayText, moneyText, paymentText, timeText } from "../bookingsView";
import { addDays, balanceDue, dayOf } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { HOME_BOOKINGS_AHEAD_DAYS, HOME_BOOKINGS_BACK_DAYS, servicesDay } from "./servicesHome";
import { SHOP_CURRENCY } from "../moneySign";
import "./home.css";

const ZONE = shopTimeZone();
const DAY = 86_400_000;
/** A day or time in the shop's own zone. */
const when = (now: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { timeZone: ZONE, ...opts }).format(now);

/** "Mon" for a day key; noon UTC, so no time zone moves it to the day before. */
const weekday = (key: string) => new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "short" }).format(new Date(`${key}T12:00:00Z`));

/** The shop's bookings around today, followed live: null while loading, "error" when they couldn't be read. */
export function useHomeBookings(enabled: boolean): Booking[] | null | "error" {
  const [rows, setRows] = useState<Booking[] | null | "error">(null);
  useEffect(() => {
    if (!enabled) return;
    const now = Date.now();
    return followBookings(new Date(now - HOME_BOOKINGS_BACK_DAYS * DAY).toISOString(), new Date(now + HOME_BOOKINGS_AHEAD_DAYS * DAY).toISOString(),
      setRows, () => setRows("error"));
  }, [enabled]);
  return rows;
}

/** How many people wait for a place in the next week (op waitlist), null until read; a failed read counts as none. */
export function useWaiting(enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const from = dayOf(Date.now(), ZONE);
    bookingsAdmin<{ waiting: Waiting[] }>("waitlist", { from, to: addDays(from, 7) })
      .then((a) => { if (live) setCount((a.waiting || []).length); }).catch(() => { if (live) setCount(0); });
    return () => { live = false; };
  }, [enabled]);
  return count;
}

/** The missed visits Home can charge for, as one To do line's words: the client by name when there is only one. */
export function feeWords(fees: readonly Booking[]): { title?: string; detail: string; action: string } {
  const b = fees[0];
  if (!b) return { detail: "", action: "Charge" };
  const day = when(Date.parse(b.start), { weekday: "short", month: "short", day: "numeric" });
  if (fees.length > 1) return { detail: `${b.customer.name} on ${day}, and ${fees.length - 1} more`, action: "Review fees" };
  return { title: `${b.customer.name} ${b.noShow ? "didn't come" : "was cancelled"}`, detail: `${day} · ${cardText(b.card)} saved`, action: `Charge ${moneyText(b.lateFeeMinor || 0, b.currency)}` };
}

export function HomeServices({ bookings, todo, extra, slim, onOpen }: {
  bookings: Booking[] | null | "error";
  /** The To do list (HomePage's TodoList). */
  todo: ReactNode;
  /** Cards after the figures, such as a running fundraiser (HomeFundraiser). */
  extra?: ReactNode;
  /** Slim lines at the foot of the page (Connect Google). */
  slim?: ReactNode;
  onOpen: (tab: string) => void;
}) {
  const now = Date.now();
  const failed = bookings === "error";
  const day = Array.isArray(bookings) ? servicesDay(bookings, now, ZONE) : null;
  const wait = failed ? "—" : "…";
  const empty = failed ? "Couldn't load your calendar." : "Loading…";
  // Clients, searched to this one (Customers reads `#customers?q=`).
  const client = (b: Booking) => `#customers?q=${encodeURIComponent(b.customer.email)}`;
  const tomorrow = addDays(dayOf(now, ZONE), 1);
  const next = day?.upcoming[0];
  const nextDay = next ? dayOf(Date.parse(next.start), ZONE) : "";
  const thatDay = day ? day.upcoming.filter((b) => dayOf(Date.parse(b.start), ZONE) === nextDay).length : 0;

  return (
    <>
      <div className="rp-home-grid">
        <section className="rp-home-card" aria-labelledby="home-appointments">
          <div className="rp-home-card-head">
            <h2 className="rp-home-h2" id="home-appointments">Today's appointments</h2>
            <button type="button" className="rp-home-link" onClick={() => onOpen("bookings")}>Calendar</button>
          </div>
          {!day ? <p className="rp-home-empty">{empty}</p>
            : !day.today.length ? <p className="rp-home-empty">Nothing booked today. New bookings show here the moment they're made.</p>
            : (
              <ul className="rp-home-rows">
                {day.today.slice(0, 6).map((b) => (
                  <li key={b.id} className="rp-home-order rp-home-visit" data-past={Date.parse(b.end) <= now || undefined}>
                    <span className="rp-home-time">{timeText(b.start, ZONE)}</span>
                    <span className="rp-home-name"><a href={client(b)}><strong>{b.customer.name}</strong></a>, {b.serviceName}{b.staffName ? ` with ${b.staffName}` : ""}{b.roomName ? ` · ${b.roomName}` : ""}</span>
                    <span className="rp-home-money">{b.priceMinor > 0 ? moneyText(b.priceMinor, b.currency) : ""}</span>
                    {b.noShow ? <StatusBadge tone="danger" glyph={false}>No-show</StatusBadge>
                      : b.priceMinor === 0 ? <StatusBadge tone="neutral" glyph={false}>{b.payment === "pack" ? "Pack" : "Free"}</StatusBadge>
                      : b.paid ? <StatusBadge tone="success" glyph={false}>Paid</StatusBadge>
                      : <StatusBadge tone="warning" glyph={false}><span title={paymentText(b)}>{b.depositPaid ? `${moneyText(balanceDue(b), b.currency)} to pay` : "To pay"}</span></StatusBadge>}
                  </li>
                ))}
                {day.today.length > 6 && <li><button type="button" className="rp-home-link" onClick={() => onOpen("bookings")}>{day.today.length - 6} more today</button></li>}
              </ul>
            )}
          {day && day.week.count > 0 && (
            <div className="rp-home-week">
              <div>
                <h3 className="rp-home-h2">Next 7 days</h3>
                <p className="rp-home-line rp-home-muted">{`${day.week.count} booked, ${day.week.hours} ${day.week.hours === 1 ? "hour" : "hours"}${day.week.takenMinor > 0 ? `, ${moneyText(day.week.takenMinor, day.today[0]?.currency || next?.currency || SHOP_CURRENCY)} paid` : ""}`}</p>
              </div>
              <Bars label="Appointments a day, today and the six days after" bars={day.bars.map((value, i) => {
                const key = addDays(dayOf(now, ZONE), i);
                return { key, value, label: value ? String(value) : undefined, axis: i ? weekday(key) : "Today", strong: i === 0, tip: `${i ? dayText(key) : "Today"}: ${value} booked` };
              })} />
            </div>
          )}
        </section>
        {todo}
      </div>

      <div className="rp-home-pair">
        <section className="rp-home-tile" data-tone="mint" aria-labelledby="home-taken">
          <h2 className="rp-home-h2" id="home-taken">Taken today</h2>
          <strong className="rp-home-mid">{day ? moneyText(day.taken.keptMinor + day.taken.tipsMinor, day.taken.currency || SHOP_CURRENCY) : wait}</strong>
          <span className="rp-home-line">{day ? (day.taken.tipsMinor ? `Including ${moneyText(day.taken.tipsMinor, day.taken.currency || SHOP_CURRENCY)} in tips` : "From today's appointments, after refunds") : empty}</span>
        </section>
        <section className="rp-home-card" aria-labelledby="home-upcoming">
          <h2 className="rp-home-h2" id="home-upcoming">{!next || nextDay === tomorrow ? "Tomorrow" : dayText(nextDay)}</h2>
          <strong className="rp-home-mid">{!day ? wait : next ? timeText(next.start, ZONE) : "Free"}</strong>
          <span className="rp-home-line rp-home-muted">{!day ? empty : next ? `${next.customer.name}, ${next.serviceName}${thatDay > 1 ? `, then ${thatDay - 1} more` : ""}` : "Nothing booked for the next week yet"}</span>
        </section>
      </div>
      {extra}
      <div className="rp-home-slims">{slim}</div>
    </>
  );
}
