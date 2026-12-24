// Home's bookings (a services shop, or one doing both that leads with them): followed live through bookingsApi, so a booking
// made on the website shows without a refresh, and the people waiting for a place.
import { useEffect, useState } from "react";
import { bookingsAdmin, followBookings, type Booking, type Waiting } from "../bookingsApi";
import { cardText, moneyText } from "../bookingsView";
import { addDays, dayOf } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { HOME_BOOKINGS_AHEAD_DAYS, HOME_BOOKINGS_BACK_DAYS } from "./servicesHome";

const ZONE = shopTimeZone();
const DAY = 86_400_000;
/** A day or time in the shop's own zone. */
const when = (now: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { timeZone: ZONE, ...opts }).format(now);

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

/** Who waits for a place in the next week (op waitlist), null until read; a failed read counts as nobody. */
export function useWaiting(enabled: boolean): Waiting[] | null {
  const [list, setList] = useState<Waiting[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const from = dayOf(Date.now(), ZONE);
    bookingsAdmin<{ waiting: Waiting[] }>("waitlist", { from, to: addDays(from, 7) })
      .then((a) => { if (live) setList(a.waiting || []); }).catch(() => { if (live) setList([]); });
    return () => { live = false; };
  }, [enabled]);
  return list;
}

/** The missed visits Home can charge for, as one To do line's words: the client by name when there is only one. */
export function feeWords(fees: readonly Booking[]): { title?: string; detail: string; action: string } {
  const b = fees[0];
  if (!b) return { detail: "", action: "Charge" };
  const day = when(Date.parse(b.start), { weekday: "short", month: "short", day: "numeric" });
  if (fees.length > 1) return { detail: `${b.customer.name} on ${day}, and ${fees.length - 1} more`, action: "Review fees" };
  return { title: `${b.customer.name} ${b.noShow ? "didn't come" : "was cancelled"}`, detail: `${day} · ${cardText(b.card)} saved`, action: `Charge ${moneyText(b.lateFeeMinor || 0, b.currency)}` };
}
