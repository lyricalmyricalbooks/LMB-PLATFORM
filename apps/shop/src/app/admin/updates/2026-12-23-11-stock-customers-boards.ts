import type { AppUpdate } from "../appUpdates";

export default {
  id: "stock-customers-boards",
  date: "2026-12-23",
  title: "Stock and Customers show what to look after first",
  summary: "Stock and sales opens with what to restock first, and says about how many weeks each product has left at the pace it sells. Every row has its photo and a bar for where the items are. Customers opens with your best customers, how many came back, and the ones drifting away, with filters for each group at the top of the list.",
  links: [{ label: "Open Stock and sales", tab: "stockroom/dashboard" }, { label: "Open Customers", tab: "customers" }],
} satisfies AppUpdate;
