import type { AppUpdate } from "../appUpdates";
export default {
  id: "admin-bugs-fixed",
  date: "2026-12-26",
  title: "Prices, stock counts and downloads you can rely on",
  summary: "Typing 12,50 now saves 12.50. A stock count is kept as you go, so a closed tab loses nothing, and two open windows no longer undo each other's changes. Analytics leaves refunds and test orders out of profit, and says so when your sales can't be read. Downloaded spreadsheets keep their accents.",
  links: [{ label: "Inventory", tab: "inventory" }, { label: "Analytics", tab: "analytics" }],
} satisfies AppUpdate;
