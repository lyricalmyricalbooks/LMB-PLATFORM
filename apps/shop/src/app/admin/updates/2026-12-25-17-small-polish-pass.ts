import type { AppUpdate } from "../appUpdates";

export default {
  id: "small-polish-pass",
  date: "2026-12-25",
  title: "A few small things tidied",
  summary: "On the Bookings week, today's date can be read on a day you are closed. Event names show in full under Money taken, the Change buttons on Points and Trade accounts match the rest, Invoices and Quotes only mark the ones billed to a stockist, and a shop that doesn't sell books reads products instead of titles on supplier orders.",
  links: [{ label: "Open Bookings", tab: "bookings" }],
} satisfies AppUpdate;
