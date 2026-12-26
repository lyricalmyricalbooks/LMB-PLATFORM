import type { AppUpdate } from "../appUpdates";
export default {
  id: "clearer-grouping",
  date: "2026-12-26",
  title: "Everything is easier to find",
  summary: "Click the search box at the top and it shows every feature your shop has, in the same groups as the menu. Marketing's tabs now sit under Offers, Write to people and Get found. Settings has a clearer order, and Backups moved there from the Stockroom menu, next to Your data. Nothing was removed, and old links still work. Checked with a sample shop on a computer and a phone.",
  links: [{ label: "Open Marketing", tab: "discounts" }, { label: "Open Backups", tab: "stockroom/backups" }],
} satisfies AppUpdate;
