import type { AppUpdate } from "../appUpdates";

export default {
  id: "booking-menu",
  date: "2026-11-30",
  title: "Your booking page now reads like a salon's menu",
  summary:
    "Book a time now opens straight onto your services as calm rows: the name, two lines of description, the price and length, and the photo on the right. The address shows once at the top, and the numbered steps only appear after a client picks a service. On a phone the logo and menu share one row, so the first service sits near the top of the screen. Lengths now read 1 hr 30 min. If you liked the bold boxes, Studio › Book a time page › Service list brings back Cards.",
  links: [
    { label: "Bookings", tab: "bookings" },
    { label: "Online store", tab: "design" },
  ],
} satisfies AppUpdate;
