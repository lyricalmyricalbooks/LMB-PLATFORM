import type { AppUpdate } from "../appUpdates";

export default {
  id: "price-check-first-state",
  date: "2026-12-29",
  title: "The tax and total check uses the state it shows",
  summary: "On the new shipping pages, Add tax and total for another country now works out the price for the state or province shown in the box, instead of leaving its tax and prices out until you picked one again.",
  links: [{ label: "Open Shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
