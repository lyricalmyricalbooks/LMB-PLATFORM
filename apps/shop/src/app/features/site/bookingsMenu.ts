// Studio › Book a time page › Service list (Booking menu plan, part 1, 30 November 2026): the booking page lists services
// as a calm menu (quiet rows, a photo on the right, like a salon's price list) unless the owner picks the bold cards.
// Photo cards (starter playbook part 7, 1 December 2026) are the same menu drawn as cards side by side, photo on top.
import { layerDesign } from "./designModel";

/** True unless the owner chose Cards. A value on the page's own canvas (design.bookingsPage) wins over the shop's. */
export function bookingsMenu(design: any): boolean {
  if (!design) return true;
  return layerDesign(design, design.bookingsPage).bookingsLayout !== "cards";
}

/** True when the owner chose Photo cards: the menu's services as cards side by side, each with its photo on top. */
export function bookingsTiles(design: any): boolean {
  if (!design) return false;
  return layerDesign(design, design.bookingsPage).bookingsLayout === "tiles";
}
