import type { AppUpdate } from "../appUpdates";

export default {
  id: "polish-leftovers",
  date: "2026-12-30",
  title: "One checklist on the product page, and plainer words",
  summary: "The product page has one checklist now: each part of the page, with what it still needs under it. Settings › Shipping keeps the list of settings beside it like the other settings pages. Card payment warnings are in plainer words. Checked on made-up data on a computer and a phone.",
  links: [{ label: "Open Shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
