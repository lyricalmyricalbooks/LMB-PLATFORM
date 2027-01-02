import type { AppUpdate } from "../appUpdates";

export default {
  id: "tidier-dates-and-receipts",
  date: "2027-01-02",
  title: "Tidier dates and receipts",
  summary: "Invoices, stockists, repeating costs and supplier orders leave the year out of a date while it is this year. In Expenses, a kind of cost with nothing spent shows an empty bar, and receipts that came by email open under their own title. End of day says plainly when nothing has sold yet.",
  links: [{ label: "Open expenses", tab: "stockroom/expenses" }],
} satisfies AppUpdate;
