import type { AppUpdate } from "../appUpdates";

export default {
  id: "tax-returns-count-everything",
  date: "2026-12-30",
  title: "Sales tax returns count delivery, memberships, tickets and rentals",
  summary: "Your sales tax return now includes the delivery customers paid for, and the tax on memberships, event tickets and rentals. An order with two tax rates in it is split properly between them. When something changes after you filed, the difference goes on your next return once. Event tickets and rentals now show in Bookkeeping as income. Returns you already filed stay as you filed them.",
  links: [{ label: "Open Tax centre", tab: "stockroom/taxcenter" }],
} satisfies AppUpdate;
