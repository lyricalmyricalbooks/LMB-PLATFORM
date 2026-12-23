import type { AppUpdate } from "../appUpdates";

export default {
  id: "sales-spreadsheet",
  date: "2026-12-23",
  title: "See what is in your sales spreadsheet",
  summary: "Sales spreadsheet now says when your Google Sheet was last sent, how many products, sales and costs it holds, and shows its latest sales, so you can check it without opening it. On a phone, the coloured tiles on Settings pages now line up with the ones below them.",
  links: [{ label: "Open Sales spreadsheet", tab: "stockroom/sheets" }],
} satisfies AppUpdate;
