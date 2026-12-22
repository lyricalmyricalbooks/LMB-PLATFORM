import type { AppUpdate } from "../appUpdates";

export default {
  id: "bookings-side-by-side",
  date: "2026-12-22",
  title: "No more hidden bookings in the week view",
  summary: "A place held for someone on the waiting list used to cover a booking at the same time. They now sit side by side, and narrow cards show the client's name first.",
  links: [{ label: "Open Bookings", tab: "bookings" }],
} satisfies AppUpdate;
