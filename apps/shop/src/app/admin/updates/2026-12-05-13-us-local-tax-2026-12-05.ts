import type { AppUpdate } from "../appUpdates";

export default {
  id: "us-local-tax-2026-12-05",
  date: "2026-12-05",
  title: "US checkout charges the full local sales tax rate",
  summary: "For orders going to 24 states (including Washington, Georgia, Ohio, Minnesota and Tennessee) and California, checkout now adds the city, county and district tax for the buyer's street address, from the states' own rate files, refreshed every month. Services and events use your shop's own address. Your books and returns still show one line per state. Sales tax › Tax rates marks the states where only the state's part is filled in, so you can add the rest.",
  links: [{ label: "Open Sales tax", tab: "settings", settingsTab: "taxes" }],
} satisfies AppUpdate;
