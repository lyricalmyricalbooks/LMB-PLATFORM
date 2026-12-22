import type { AppUpdate } from "../appUpdates";

export default {
  id: "helper-answers",
  date: "2026-12-22",
  title: "Ask the shop helper about your sales and stock",
  summary:
    "If the shop helper is on, you can now ask questions such as what sold best this month or what is sold out, and ask for changes such as a sale on your best seller. It reads figures only, never who bought.",
  links: [{ label: "Shop helper settings", tab: "settings", settingsTab: "plan" }],
} satisfies AppUpdate;
