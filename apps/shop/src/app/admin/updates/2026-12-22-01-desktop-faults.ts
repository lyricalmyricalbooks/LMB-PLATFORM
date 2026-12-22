import type { AppUpdate } from "../appUpdates";

export default {
  id: "desktop-faults",
  date: "2026-12-22",
  title: "Fixes to security, shipping and empty lists",
  summary: "Settings > Security no longer reloads itself over and over, one flat shipping price is no longer reported as unable to ship, and short empty messages sit properly inside their cards.",
  links: [{ label: "Open shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
