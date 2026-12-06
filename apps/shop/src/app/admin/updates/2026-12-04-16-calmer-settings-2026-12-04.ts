import type { AppUpdate } from "../appUpdates";

export default {
  id: "calmer-settings-2026-12-04",
  date: "2026-12-04",
  title: "Calmer Settings",
  summary: "On a laptop, Shipping's five parts (Overview, Profiles, Carrier and labels, Pickup and local delivery, Returns) are now links under Shipping in the settings list, instead of a second row of tabs. Google and Apps keep the settings list beside them. On Team, Invite person opens the invite in its own window, so the page is just your people. If your settings can't load, the page says so with a Try again button.",
  links: [{ label: "Shipping", tab: "settings", settingsTab: "shipping" }, { label: "Team", tab: "settings", settingsTab: "team" }],
} satisfies AppUpdate;
