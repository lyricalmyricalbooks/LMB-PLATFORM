import type { AppUpdate } from "../appUpdates";

export default {
  id: "bolder-every-page",
  date: "2026-12-23",
  title: "A bolder look on every page",
  summary: "Every page opens with a big title and its own coloured picture, the menu and the phone's bottom bar have pictures too, empty pages show what they will look like once they fill up, and half-width windows keep their charts. Home, Events, Bookings, Emails and Online store are redrawn with more colour and photos.",
  links: [{ label: "Open Home", tab: "overview" }, { label: "Open Events", tab: "events" }, { label: "Open Emails", tab: "settings", settingsTab: "notifications" }],
} satisfies AppUpdate;
