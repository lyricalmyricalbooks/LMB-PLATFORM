import type { AppUpdate } from "../appUpdates";

export default {
  id: "waitlist-person-price",
  date: "2026-12-23",
  title: "Waitlist bookings use the right price for the person",
  summary: "Booking someone in from the waitlist with a chosen team member now uses that person's own length and price, as New booking already did. The Helper also adds up your week for you: what's still to pay, and who on your team is busiest.",
  links: [{ label: "Open Bookings", tab: "bookings" }],
} satisfies AppUpdate;
