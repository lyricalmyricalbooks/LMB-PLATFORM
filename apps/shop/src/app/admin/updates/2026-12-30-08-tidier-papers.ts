import type { AppUpdate } from "../appUpdates";

export default {
  id: "tidier-papers",
  date: "2026-12-30",
  title: "Tidier printed papers and order emails",
  summary: "On invoices and bills, names and email addresses now stay on one line, and a paid invoice says Total instead of Total due. A packing slip's second page shows the order number. Printing a year of bills no longer adds blank pages. The emails to your makers, suppliers and stockists now carry your shop's name. Checked by printing made-up examples.",
  links: [{ label: "Open orders", tab: "orders" }],
} satisfies AppUpdate;
