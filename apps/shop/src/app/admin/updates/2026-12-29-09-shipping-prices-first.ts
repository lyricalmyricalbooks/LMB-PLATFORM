import type { AppUpdate } from "../appUpdates";

export default {
  id: "shipping-prices-first",
  date: "2026-12-29",
  title: "Delivery prices first, and a shorter pickup form",
  summary: "On the new shipping pages, a profile you already have opens on its prices, with its name and products underneath. When you add a pickup spot, you only see its name, fee and address. Opening hours, instructions and who can use it are one press away.",
  links: [{ label: "Open Shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
