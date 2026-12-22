import type { AppUpdate } from "../appUpdates";

export default {
  id: "helper-away",
  date: "2026-12-22",
  title: "The shop helper can work while you're away",
  summary: "Choose under While you're away what it only tells you about and what it asks first. After ten yeses it can do a small job itself, tell you, and you can undo it.",
  links: [{ label: "Shop helper settings", tab: "settings", settingsTab: "plan" }],
} satisfies AppUpdate;
