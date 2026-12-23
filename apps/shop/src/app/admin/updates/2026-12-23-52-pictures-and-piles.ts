import type { AppUpdate } from "../appUpdates";
export default {
  id: "pictures-and-piles",
  date: "2026-12-23",
  title: "Money pages with pictures, and calmer lists",
  summary: "The ledger, costs that may be missing, your bills and the spreadsheet's latest sales now show the product's photo or a small icon, so you can find a line at a glance. A receipt that repeats every month is one pile you can open. Sales tax rates are grouped by province or state: open one to change its rates. Google's services are one tidy list with their switches. Rentals without a photo ask for one, member posts show their day, and lists keep colour for the lines that need you.",
  links: [{ label: "Open Money in and out", tab: "stockroom/reconcile" }, { label: "Open Sales tax", tab: "settings", settingsTab: "taxes" }, { label: "Open Google", tab: "settings", settingsTab: "google" }],
} satisfies AppUpdate;
