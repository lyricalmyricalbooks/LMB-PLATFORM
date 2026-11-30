import type { AppUpdate } from "../appUpdates";

export default {
  id: "service-details-page",
  date: "2026-11-30",
  title: "Each service has its own page on your booking page",
  summary:
    "When a client taps a service on your booking page, they now see its own page first: a big photo, the whole description, its lengths and add-ons, how it is paid and your cancel rule, then Choose a time. Each one has its own link you can share, and Back in the browser goes from the times to the service and from the service to the list. Shown when Studio › Book a time page › Service list is set to the menu.",
  links: [{ label: "Bookings", tab: "bookings" }, { label: "Online store", tab: "design" }],
} satisfies AppUpdate;
