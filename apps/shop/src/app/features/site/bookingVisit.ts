// "Where bookings came from": one visit from a tagged link (`?from=instagram`), counted once per browser session, for the
// booking page and the link page.
import { bookingChannel } from "../../../shared/bookingTimes";
import { askBooking } from "./bookTimeAsk";
import { isBookingPreview } from "./bookTimePreview";

export function hitBookingChannelOnce(fromParam: string, page: "links" | "book"): void {
  if (isBookingPreview()) return;
  const ch = bookingChannel(fromParam) || "website";
  const key = `colophon.booking.ch.${ch}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* private browsing */ }
  void askBooking("bookingChannelHit", { channel: ch, page }).catch(() => {});
}
