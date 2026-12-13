import type { AppUpdate } from "../appUpdates";

export default {
  id: "shop-region",
  date: "2026-12-11",
  title: "Check your country and currency",
  summary: "See your shop’s currency, time zone, units and tax setup together in Settings. Orders paid in another currency also show the recorded exchange rate when available.",
  links: [{ label: "Open Settings", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
