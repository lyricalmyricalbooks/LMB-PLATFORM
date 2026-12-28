import type { AppUpdate } from "../appUpdates";

export default {
  id: "tickets-rentals-bugs-fixed",
  date: "2026-12-28",
  title: "Tickets, rentals and payment pages: a round of bugs fixed",
  summary: "Move an event's day or place, and tickets already sold now show the new details, in the buyer's page and in any ticket email sent from then on. If you call an event off while somebody is paying, their money goes back by itself and no tickets are sent. On the rentals page, a busy moment is no longer shown as no times left, a price you just changed is explained, and a paid booking is never called not found by mistake. An invoice's payment link no longer says it is closed when it only failed to load. Pressing Back from the card page makes the pay button work again everywhere. Blog posts show the price you really charge. A deletion request is kept even when the same person asked for a copy that day. Checked with automatic tests, not with a real payment.",
  links: [{ label: "Events", tab: "events" }, { label: "Rentals", tab: "rentals" }],
} satisfies AppUpdate;
