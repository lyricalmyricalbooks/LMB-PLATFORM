import type { AppUpdate } from "../appUpdates";

export default {
  id: "one-tax-switch-2026-12-05",
  date: "2026-12-05",
  title: "Your Sales tax answers now reach invoices, the till and memberships",
  summary: "The tax rate on a new invoice now fills in from your Sales tax answers, for the place the person lives; you can still type your own. Sales at the till and at fairs use your home rate, with tax included in the price, unless you set your own. Memberships and gift memberships now add sales tax to each payment when you collect it, and your membership page says \"plus sales tax\" under each price. People who are already members keep paying what they agreed to. Bookings, events and rentals already followed your answers.",
  links: [{ label: "Open Sales tax", tab: "settings", settingsTab: "taxes" }, { label: "Members", tab: "memberships" }],
} satisfies AppUpdate;
