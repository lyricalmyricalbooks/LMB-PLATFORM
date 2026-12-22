import type { AppUpdate } from "../appUpdates";

export default {
  id: "ask-helper",
  date: "2026-12-22",
  title: "Ask your shop helper for a change",
  summary:
    "If the shop helper is switched on, Home now has a box where you type what you want, such as a weekend sale or a discount code. You see each value as it is and as it would be, and nothing changes until you say yes. Undo puts it back.",
  links: [{ label: "Shop helper settings", tab: "settings", settingsTab: "plan" }],
} satisfies AppUpdate;
